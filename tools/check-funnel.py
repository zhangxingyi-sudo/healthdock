#!/usr/bin/env python3
"""Check HealthDock site funnel links, nav CTA, and regional copy rules."""

from __future__ import annotations

import html
import re
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent.parent

GUIDE_FILES = {
    "en/apple-health-on-mac/index.html",
    "en/apple-health-mcp/index.html",
    "en/ai-daily-health-report/index.html",
    "en/log-life-events-health-data/index.html",
    "en/methodology/index.html",
    "en/apple-health-wrapped/index.html",
    "en/apple-health-ai-outside-us/index.html",
    "en/apple-health-claude-code/index.html",
    "en/apple-health-codex/index.html",
    "en/apple-health-to-excel/index.html",
    "en/best-apple-health-export-apps/index.html",
    "en/health-auto-export-alternative/index.html",
    "en/open-apple-health-export-zip-mac/index.html",
}

YEAR_REVIEW_FILES = {
    "en/tools/apple-health-year-in-review/index.html",
    "zh/year-in-review/index.html",
}

CT_ORDER = ["site-home", "site-tools", "site-guides", "site-app", "site-zh", "site-year", "site-sync"]
# Pages that also carry the "one export vs daily sync" block, whose buttons use ct=site-sync.
SYNC_COMPARE_FILES = {
    "en/tools/apple-health-to-chatgpt/index.html",
    "en/tools/apple-health-to-claude/index.html",
}
ALLOWED_APP_IDS = {"6835269846", "6835271429"}

# Other developers' App Store pages cited as sources. Not funnel links: skipped by the checks and the counts.
CITED_APP_IDS = {
    "en/apple-health-wrapped/index.html": {"6739229787", "6739070492", "6445907634"},
}

# Matches direct App Store URLs and JS-concatenated URLs pointing to a specific app id.
APP_LINK_RE = re.compile(
    r"""https://apps\.apple\.com/(?:[^"'<>\n]*?|'\s*\+\s*\w+\s*\+\s*'[^"'<>\n]*?)/id(\d+)([^"'<>\s)]*)"""
)
HTML_ATTR_RE = re.compile(r"""\b[\w:-]+\s*=\s*(?:"([^"]*)"|'([^']*)')""")
SCRIPT_BLOCK_RE = re.compile(r"<script\b[^>]*>.*?</script>", re.IGNORECASE | re.DOTALL)
NAV_LINKS_RE = re.compile(r'<nav\b[^>]*class="[^"]*\bnav-links\b[^"]*"')
NAV_CTA_RE = re.compile(r'class="[^"]*\bnav-cta\b[^"]*"')


def is_in_html_attr(line: str, match: re.Match[str]) -> bool:
    for am in HTML_ATTR_RE.finditer(line):
        group_idx = 1 if am.group(1) is not None else 2
        if am.start(group_idx) <= match.start() and match.end() <= am.end(group_idx):
            return True
    return False


# Privacy, terms and refund pages: Chinese at the site root, English under en/.
ZH_LEGAL_FILES = {"privacy.html", "terms.html", "refund.html"}
EN_LEGAL_FILES = {"en/privacy.html", "en/terms.html", "en/refund.html"}


def expected_path_prefix(rel_path: str) -> str:
    if rel_path.startswith("zh/") or rel_path == "app/index.html" or rel_path in ZH_LEGAL_FILES:
        return "/cn/app/apple-store/"
    return "/app/apple-store/"


def expected_ct(rel_path: str) -> str | None:
    if rel_path in YEAR_REVIEW_FILES:
        return "site-year"
    if rel_path in {"index.html", "en/index.html"}:
        return "site-home"
    if re.fullmatch(r"en/tools/[^/]+/index\.html", rel_path):
        return "site-tools"
    if rel_path in GUIDE_FILES or rel_path in EN_LEGAL_FILES:
        return "site-guides"
    if rel_path == "app/index.html":
        return "site-app"
    if rel_path.startswith("zh/") or rel_path in ZH_LEGAL_FILES:
        return "site-zh"
    return None


def iter_html_files(root: Path) -> list[Path]:
    files: list[Path] = []
    for path in sorted(root.rglob("*.html")):
        rel = path.relative_to(root)
        if any(part.startswith(".") or part.startswith("_") for part in rel.parts):
            continue
        files.append(path)
    return files


def main() -> int:
    errors: list[str] = []
    counts: dict[str, int] = {ct: 0 for ct in CT_ORDER}

    for path in iter_html_files(ROOT):
        rel = path.relative_to(ROOT).as_posix()
        text = path.read_text(encoding="utf-8")
        raw_lines = text.splitlines(keepends=True)
        lines = [raw_line.rstrip("\r\n") for raw_line in raw_lines]
        script_spans = [m.span() for m in SCRIPT_BLOCK_RE.finditer(text)]
        exp_ct = expected_ct(rel)
        exp_prefix = expected_path_prefix(rel)
        is_english = bool(re.search(r'<html\b[^>]*\blang="en"', text))

        # 1. Check all apps.apple.com/.../id<digits> links
        line_offset = 0
        for lineno, (raw_line, line) in enumerate(zip(raw_lines, lines), start=1):
            for match in APP_LINK_RE.finditer(line):
                full_match = match.group(0)
                app_id = match.group(1)
                suffix = match.group(2)

                if app_id in CITED_APP_IDS.get(rel, set()):
                    continue

                if app_id not in ALLOWED_APP_IDS:
                    errors.append(
                        f"{rel}:{lineno}: unexpected App Store app id '{app_id}' "
                        f"(allowed: {', '.join(sorted(ALLOWED_APP_IDS))}): {full_match}"
                    )

                if exp_ct is None:
                    errors.append(
                        f"{rel}:{lineno}: unexpected App Store link in file with no ct mapping: {full_match}"
                    )
                    continue

                if f"app/apple-store/id{app_id}" not in full_match:
                    errors.append(
                        f"{rel}:{lineno}: missing '/app/apple-store/id{app_id}' path segment: {full_match}"
                    )

                abs_pos = line_offset + match.start()
                in_script = any(start <= abs_pos < end for start, end in script_spans)
                is_html_attr = (not in_script) and is_in_html_attr(line, match)
                if is_html_attr:
                    parsed_full = urlparse(html.unescape(full_match))
                    if not parsed_full.path.startswith(exp_prefix):
                        errors.append(
                            f"{rel}:{lineno}: expected path starting with '{exp_prefix}', "
                            f"got '{parsed_full.path}': {full_match}"
                        )
                    # Raw unescaped '&' inside HTML attribute is invalid.
                    if re.search(r"&(?!amp;)", suffix):
                        errors.append(
                            f"{rel}:{lineno}: unescaped '&' in HTML attribute: {full_match}"
                        )
                    decoded_suffix = html.unescape(suffix)
                else:
                    if "&amp;" in suffix:
                        errors.append(
                            f"{rel}:{lineno}: HTML-escaped '&amp;' inside non-attribute URL: {full_match}"
                        )
                    decoded_suffix = suffix

                parsed = urlparse("https://apps.apple.com/x" + decoded_suffix)
                qs = parse_qs(parsed.query, keep_blank_values=True)

                if qs.get("pt") != ["129807629"]:
                    errors.append(
                        f"{rel}:{lineno}: expected pt=129807629, got {qs.get('pt')}: {full_match}"
                    )
                if qs.get("mt") != ["8"]:
                    errors.append(
                        f"{rel}:{lineno}: expected mt=8, got {qs.get('mt')}: {full_match}"
                    )
                is_sync = qs.get("ct") == ["site-sync"] and rel in SYNC_COMPARE_FILES
                if not is_sync and qs.get("ct") != [exp_ct]:
                    errors.append(
                        f"{rel}:{lineno}: expected ct={exp_ct}, got {qs.get('ct')}: {full_match}"
                    )

                counts["site-sync" if is_sync else exp_ct] += 1

            # 3. Check deprecated regional copy
            if "Works outside the US (UK, EU" in line:
                errors.append(
                    f"{rel}:{lineno}: deprecated phrase 'Works outside the US (UK, EU' still present"
                )
            if is_english and "Not available in the EU." in line:
                errors.append(
                    f"{rel}:{lineno}: standalone 'Not available in the EU.' still present in English page"
                )

            line_offset += len(raw_line)

        # 2. Check nav-cta count on pages with nav-links
        nav_lines = [
            lineno for lineno, line in enumerate(lines, start=1) if NAV_LINKS_RE.search(line)
        ]
        if nav_lines:
            cta_count = len(NAV_CTA_RE.findall(text))
            if cta_count != 1:
                errors.append(
                    f"{rel}:{nav_lines[0]}: expected exactly 1 nav-cta on page with nav-links, found {cta_count}"
                )

    if errors:
        for err in errors:
            print(err, file=sys.stderr)
        return 1

    for ct in CT_ORDER:
        print(f"{ct}: {counts[ct]}")
    print("OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
