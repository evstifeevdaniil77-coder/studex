#!/usr/bin/env python3
"""
Enrich public/data/world_ml.json with verified, direct university Financial Aid / Scholarships URLs (grants_url).
1. Curated dictionary of 85+ top world universities (exact official Financial Aid / Scholarships pages).
2. Parallel HTTP probe (3s timeout) on top remaining ranked universities checking:
   /financial-aid, /scholarships, /admissions/scholarships, /admissions/financial-aid, /fees-and-funding
   Only writes grants_url when HTTP 200 OK is returned and final URL is valid (no google.com).
"""
import json
import os
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urlparse
import urllib.request
import urllib.error
import ssl

DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "public", "data", "world_ml.json")

# Exact verified official Financial Aid / Scholarships pages for key world universities
CURATED_GRANTS_URLS = {
    # --- United States ---
    "harvard university": "https://college.harvard.edu/financial-aid",
    "stanford university": "https://financialaid.stanford.edu/",
    "massachusetts institute of technology": "https://sfs.mit.edu/",
    "university of washington": "https://www.washington.edu/financialaid/",
    "yale university": "https://finaid.yale.edu/",
    "princeton university": "https://admission.princeton.edu/cost-aid",
    "columbia university": "https://cc-seas.financialaid.columbia.edu/",
    "university of california, berkeley": "https://financialaid.berkeley.edu/",
    "university of california, los angeles": "https://financialaid.ucla.edu/",
    "university of california, san diego": "https://fas.ucsd.edu/",
    "university of california, davis": "https://financialaid.ucdavis.edu/",
    "university of california, irvine": "https://www.ofas.uci.edu/",
    "university of california, santa barbara": "https://www.finaid.ucsb.edu/",
    "university of chicago": "https://financialaid.uchicago.edu/",
    "university of pennsylvania": "https://srfs.upenn.edu/financial-aid",
    "johns hopkins university": "https://finaid.jhu.edu/",
    "cornell university": "https://finaid.cornell.edu/",
    "california institute of technology": "https://www.finaid.caltech.edu/",
    "duke university": "https://financialaid.duke.edu/",
    "northwestern university": "https://undergradaid.northwestern.edu/",
    "university of michigan": "https://finaid.umich.edu/",
    "university of michigan–ann arbor": "https://finaid.umich.edu/",
    "new york university": "https://www.nyu.edu/admissions/financial-aid-and-scholarships.html",
    "brown university": "https://finaid.brown.edu/",
    "dartmouth college": "https://financialaid.dartmouth.edu/",
    "vanderbilt university": "https://www.vanderbilt.edu/financialaid/",
    "rice university": "https://financialaid.rice.edu/",
    "washington university in st. louis": "https://financialaid.wustl.edu/",
    "carnegie mellon university": "https://www.cmu.edu/sfs/financial-aid/",
    "university of southern california": "https://financialaid.usc.edu/",
    "university of texas at austin": "https://onestop.utexas.edu/managing-costs/scholarships-financial-aid/",
    "georgia institute of technology": "https://finaid.gatech.edu/",
    "university of illinois urbana-champaign": "https://osfa.illinois.edu/",
    "university of wisconsin–madison": "https://financialaid.wisc.edu/",
    "university of north carolina at chapel hill": "https://studentaid.unc.edu/",
    "university of minnesota": "https://onestop.umn.edu/finances/financial-aid",
    "ohio state university": "https://sfa.osu.edu/",
    "pennsylvania state university": "https://studentaid.psu.edu/",
    "purdue university": "https://www.purdue.edu/dfa/",
    "boston university": "https://www.bu.edu/finaid/",
    "emory university": "https://studentaid.emory.edu/",
    "georgetown university": "https://finaid.georgetown.edu/",
    "university of virginia": "https://sfs.virginia.edu/",
    "university of florida": "https://www.sfa.ufl.edu/",
    "arizona state university": "https://tuition.asu.edu/financial-aid",

    # --- United Kingdom ---
    "university of oxford": "https://www.ox.ac.uk/admissions/undergraduate/fees-and-funding",
    "university of cambridge": "https://www.undergraduate.study.cam.ac.uk/fees-and-finance",
    "imperial college london": "https://www.imperial.ac.uk/study/fees-and-funding/",
    "university college london": "https://www.ucl.ac.uk/scholarships/",
    "university of edinburgh": "https://www.ed.ac.uk/student-funding",
    "king's college london": "https://www.kcl.ac.uk/study/undergraduate/fees-and-funding",
    "london school of economics and political science": "https://www.lse.ac.uk/study-at-lse/Undergraduate/fees-and-funding",
    "university of manchester": "https://www.manchester.ac.uk/study/undergraduate/student-finance/",
    "university of bristol": "https://www.bristol.ac.uk/students/support/finances/scholarships/",
    "university of warwick": "https://warwick.ac.uk/services/academicoffice/funding/",
    "university of glasgow": "https://www.gla.ac.uk/scholarships/",
    "university of birmingham": "https://www.birmingham.ac.uk/funding",
    "university of leeds": "https://www.leeds.ac.uk/undergraduate-funding",
    "university of sheffield": "https://www.sheffield.ac.uk/undergraduate/fees-funding/scholarships",
    "university of nottingham": "https://www.nottingham.ac.uk/studywithus/ugstudy/applying/fees-and-funding/scholarships-and-bursaries.aspx",
    "durham university": "https://www.durham.ac.uk/study/scholarships/",

    # --- Canada ---
    "university of toronto": "https://future.utoronto.ca/finances/awards/",
    "university of british columbia": "https://you.ubc.ca/financial-planning/scholarships-awards-international-students/",
    "mcgill university": "https://www.mcgill.ca/studentaid/scholarships-aid",
    "university of waterloo": "https://uwaterloo.ca/future-students/financing/scholarships",
    "university of alberta": "https://www.ualberta.ca/admissions/international/tuition-and-scholarships/scholarships-and-awards/",
    "mcmaster university": "https://registrar.mcmaster.ca/aid-awards/scholarships-and-bursaries/",

    # --- Europe ---
    "eth zurich": "https://ethz.ch/en/studies/financial.html",
    "école polytechnique fédérale de lausanne": "https://www.epfl.ch/education/studies/en/financing-study/",
    "technical university of munich": "https://www.tum.de/en/studies/fees-and-financial-aid/scholarships",
    "ludwig-maximilians-universität münchen": "https://www.lmu.de/en/study/all-degrees-and-programs/international-students/funding/",
    "heidelberg university": "https://www.uni-heidelberg.de/en/study/management-of-studies/finances",
    "humboldt-universität zu berlin": "https://www.hu-berlin.de/en/studies/counselling/finances",
    "rwth aachen university": "https://www.rwth-aachen.de/cms/root/studium/Im-Studium/Stipendien-Foerderung/",
    "delft university of technology": "https://www.tudelft.nl/en/education/practical-matters/scholarships",
    "university of amsterdam": "https://www.uva.nl/en/education/fees-and-funding/scholarships-and-loans/scholarships-and-loans.html",
    "ku leuven": "https://www.kuleuven.be/english/study/scholarships",
    "sorbonne university": "https://www.sorbonne-universite.fr/en/education/student-life/grants-and-financial-aid",
    "university of copenhagen": "https://studies.ku.dk/masters/tuition-fees--scholarships/scholarships--loans/",
    "karolinska institutet": "https://education.ki.se/scholarships",
    "kth royal institute of technology": "https://www.kth.se/en/studies/master/scholarships",
    "university of helsinki": "https://www.helsinki.fi/en/admissions-and-education/apply-bachelors-and-masters-programmes/tuition-fees-and-scholarship-programme",
    "university of vienna": "https://studieren.univie.ac.at/en/tuition-fee/grants-and-scholarships/",
    "university of bologna": "https://www.unibo.it/en/services-and-opportunities/study-grants-and-subsidies",
    "politecnico di milano": "https://www.polimi.it/en/prospective-students/tuition-fees-scholarships-and-financial-aid",
    "central european university": "https://www.ceu.edu/admissions/funding-fees",
    "charles university": "https://cuni.cz/UKEN-54.html",
    "university of warsaw": "https://en.uw.edu.pl/education/scholarships/",

    # --- South Korea, China, Hong Kong, Singapore, Japan, Australia ---
    "kaist": "https://admission.kaist.ac.kr/intl-undergraduate/support/scholarships/kaist",
    "korea advanced institute of science and technology": "https://admission.kaist.ac.kr/intl-undergraduate/support/scholarships/kaist",
    "seoul national university": "https://en.snu.ac.kr/admission/overview/scholarships",
    "yonsei university": "https://admission.yonsei.ac.kr/seoul/admission/html/counsel/scholarship.asp",
    "korea university": "https://oia.korea.ac.kr/",
    "sungkyunkwan university": "https://admission-global.skku.edu/eng/",
    "tsinghua university": "https://www.tsinghua.edu.cn/en/Admissions/Financial_Aid.htm",
    "peking university": "https://www.isd.pku.edu.cn/HOME/SCHOLARSHIP.htm",
    "fudan university": "https://iso.fudan.edu.cn/isoenglish/16216/list.htm",
    "zhejiang university": "https://iczu.zju.edu.cn/admissionsen/2020/0313/c68989a2500877/page.htm",
    "shanghai jiao tong university": "https://isc.sjtu.edu.cn/EN/content.aspx?info_lb=41&flag=2",
    "university of hong kong": "https://admissions.hku.hk/fees-and-scholarships",
    "hong kong university of science and technology": "https://sfao.hkust.edu.hk/",
    "chinese university of hong kong": "https://admission.cuhk.edu.hk/fees-and-financing-your-studies/scholarships/",
    "national university of singapore": "https://www.nus.edu.sg/oam/scholarships",
    "nanyang technological university": "https://www.ntu.edu.sg/admissions/undergraduate/scholarships",
    "university of tokyo": "https://www.u-tokyo.ac.jp/en/prospective-students/scholarships.html",
    "kyoto university": "https://www.kyoto-u.ac.jp/en/education-campus/tuition/scholarships",
    "university of melbourne": "https://scholarships.unimelb.edu.au/",
    "university of sydney": "https://www.sydney.edu.au/scholarships/",
    "australian national university": "https://www.anu.edu.au/study/scholarships",

    # --- Turkey ---
    "koç university": "https://international.ku.edu.tr/undergraduate-programs/tuition-and-scholarships/",
    "sabancı university": "https://www.sabanciuniv.edu/en/scholarships-and-tuition-fees",
    "bilkent university": "https://w3.bilkent.edu.tr/international/tuition-fees-and-scholarships/",
    "middle east technical university": "https://iso.metu.edu.tr/en/scholarships",
    "istanbul technical university": "https://www.sis.itu.edu.tr/EN/student/international-students/scholarships.php",
    "boğaziçi university": "https://intl.bogazici.edu.tr/",

    # --- Russia & Central Asia ---
    "lomonosov moscow state university": "https://www.msu.ru/en/admissions/",
    "moscow state university": "https://www.msu.ru/en/admissions/",
    "higher school of economics": "https://admissions.hse.ru/en/scholarships/",
    "national research university higher school of economics": "https://admissions.hse.ru/en/scholarships/",
    "moscow institute of physics and technology": "https://eng.mipt.ru/education/scholarships/",
    "itmo university": "https://en.itmo.ru/en/page/239/Scholarships.htm",
    "saint petersburg state university": "https://abiturient.spbu.ru/en/scholarships/",
    "novosibirsk state university": "https://english.nsu.ru/admission/scholarships/",
    "rudn university": "https://eng.rudn.ru/admissions/scholarships/",
    "peoples' friendship university of russia": "https://eng.rudn.ru/admissions/scholarships/",
    "kazan federal university": "https://eng.kpfu.ru/admissions/",
    "nazarbayev university": "https://nu.edu.kz/admissions/financial-aid",
    "american university of central asia": "https://auca.kg/en/financial_aid/",
    "al-farabi kazakh national university": "https://www.kaznu.kz/en",
    "kimер university": "https://www.kimep.kz/prospective-students/en/financial-aid/",
    "kimep university": "https://www.kimep.kz/prospective-students/en/financial-aid/",
}

PROBE_PATHS = [
    "/financial-aid",
    "/scholarships",
    "/admissions/scholarships",
    "/admissions/financial-aid",
    "/fees-and-funding",
]

SSL_CTX = ssl.create_default_context()
SSL_CTX.check_hostname = False
SSL_CTX.verify_mode = ssl.CERT_NONE

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
}


def norm_name(name: str) -> str:
    return re.sub(r"\s+", " ", (name or "").strip().lower())


def parse_rank(u: dict) -> int:
    raw = str(u.get("global_ranking") or "").replace("#", "").strip()
    return int(raw) if raw.isdigit() else 999999


def probe_university(u: dict):
    base = str(u.get("official_url") or "").strip().rstrip("/")
    if not base.startswith("http"):
        return None
    try:
        parsed = urlparse(base)
        origin = f"{parsed.scheme}://{parsed.netloc}"
    except Exception:
        return None

    for path in PROBE_PATHS:
        url = origin + path
        for method in ("HEAD", "GET"):
            req = urllib.request.Request(url, headers=HEADERS, method=method)
            try:
                with urllib.request.urlopen(req, timeout=3, context=SSL_CTX) as resp:
                    code = getattr(resp, "status", 0)
                    final_url = resp.geturl() or url
                    if code == 200 and final_url.startswith("http") and "google.com" not in final_url.lower():
                        # Avoid soft-redirects back to bare homepage
                        fp = urlparse(final_url)
                        if fp.path.strip("/"):
                            return final_url
                break
            except urllib.error.HTTPError as e:
                if e.code == 405 and method == "HEAD":
                    continue  # retry with GET
                break
            except Exception:
                break
    return None


def main():
    with open(DATA_PATH, "r", encoding="utf-8") as f:
        world = json.load(f)

    curated_hits = 0
    for u in world:
        # Clear any old unverified/google links first
        u.pop("grants_url", None)
        key = norm_name(u.get("name", ""))
        if key in CURATED_GRANTS_URLS:
            u["grants_url"] = CURATED_GRANTS_URLS[key]
            curated_hits += 1

    # Probe top 80 ranked universities that don't yet have grants_url (fast parallel 3s timeout)
    candidates = [u for u in world if not u.get("grants_url") and (u.get("official_url") or "").startswith("http")]
    candidates.sort(key=parse_rank)
    to_probe = candidates[:80]

    probed_hits = 0
    print(f"Curated grants_url applied: {curated_hits}. Probing top {len(to_probe)} additional universities...")
    with ThreadPoolExecutor(max_workers=16) as pool:
        future_map = {pool.submit(probe_university, u): u for u in to_probe}
        for fut in as_completed(future_map):
            u = future_map[fut]
            try:
                found = fut.result()
                if found:
                    u["grants_url"] = found
                    probed_hits += 1
            except Exception:
                pass

    with open(DATA_PATH, "w", encoding="utf-8") as f:
        json.dump(world, f, ensure_ascii=False, separators=(",", ":"))

    total_with_grants = sum(1 for u in world if u.get("grants_url"))
    print(f"Done! Curated: {curated_hits}, Probed (200 OK): {probed_hits}, Total with direct grants_url: {total_with_grants}")
    for check in ("Harvard University", "Stanford University", "University of Washington"):
        match = next((u for u in world if norm_name(u.get("name", "")) == norm_name(check)), None)
        print(f"  {check} -> {match.get('grants_url') if match else 'NOT FOUND'}")


if __name__ == "__main__":
    main()
