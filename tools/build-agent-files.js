#!/usr/bin/env node
/* Builds the machine-readable files that let AI agents (and search engines) use the site without running JavaScript:
     llms.txt, llms-full.txt   — Markdown summaries (https://llmstxt.org)
     api/courses.json          — every resource, with FR/DE descriptions
     api/paths.json            — roadmap stages and the FDE learning path
     sitemap.xml, robots.txt
     index.html                — JSON-LD + a static course catalog (between AGENT markers)
   Run after editing content:   node tools/build-agent-files.js
   Verify files are current:    node tools/build-agent-files.js --check   (exits 1 if stale) */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const SITE = "https://chediy.github.io/ai-engineer-hub/";
const CHECK = process.argv.includes("--check");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

function merge(a, b) { for (const k of Object.keys(b)) { const v = b[k]; if (v && typeof v === "object" && !Array.isArray(v)) { a[k] = a[k] || {}; merge(a[k], v); } else a[k] = v; } return a; }
function run(files) {
  const packs = {}; const ctx = { window: {}, console };
  ctx.I18N = { add: (l, p) => (packs[l] = merge(packs[l] || {}, p)) };
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(read(f), ctx, { filename: f });
  return { win: ctx.window, packs };
}
const src = run(["assets/js/data.js", "assets/js/content.js", "assets/js/quiz-data.js", "assets/i18n/en/ui.js"]);
const D = src.win.AI_DATA, C = src.win.AI_CONTENT, QN = src.win.QUIZ_BANK.length;
const TR = {};
for (const l of ["fr", "de"]) TR[l] = (run(["data", "content"].map((f) => `assets/i18n/${l}/${f}.js`)).packs[l]) || {};

const text = (s) => String(s).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
const byId = Object.fromEntries(D.courses.map((c) => [c.id, c]));
const LEVELS = ["beginner", "intermediate", "professional"];
const link = (q) => SITE + q;
const courseLink = (id) => link(`?course=${encodeURIComponent(id)}#courses`);
const prov = (c) => D.providers[c.provider].name;
const reqText = (c) => c.req.length ? c.req.map((r) => D.reqs[r].label).join(", ") : "none";
const meta = (c) => [prov(c), D.levels[c.level].label, c.topics.map((t) => D.topics[t].label).join(", "), D.formats[c.format].label, c.cost, c.duration, "prerequisites: " + reqText(c)].join(" · ");
const resLine = (id) => { const c = byId[id]; return c ? `[${c.title}](${c.url})` : id; };

/* ---------------- JSON ---------------- */
const coursesJson = {
  name: "AI Engineer Hub — course catalog",
  site: SITE,
  description: "Curated links to external AI learning resources. Content belongs to the linked owners; this file is licensed CC BY 4.0.",
  languages: ["en", "fr", "de"],
  count: D.courses.length,
  levels: Object.fromEntries(LEVELS.map((l) => [l, { label: D.levels[l].label, description: D.levels[l].desc }])),
  topics: Object.fromEntries(Object.entries(D.topics).map(([k, t]) => [k, t.label])),
  formats: Object.fromEntries(Object.entries(D.formats).map(([k, f]) => [k, f.label])),
  prerequisites: Object.fromEntries(Object.entries(D.reqs).map(([k, r]) => [k, { en: r.label, fr: ((TR.fr.data || {}).reqs || {})[k] || null, de: ((TR.de.data || {}).reqs || {})[k] || null }])),
  providers: Object.fromEntries(Object.entries(D.providers).map(([k, p]) => [k, { name: p.name, site: p.site, description: p.blurb }])),
  courses: D.courses.map((c) => ({
    id: c.id, title: c.title, url: c.url, provider: c.provider, level: c.level, topics: c.topics, format: c.format,
    cost: c.cost, duration: c.duration, prerequisites: c.req, alsoAvailableIn: c.langs,
    description: { en: c.desc, fr: ((TR.fr.data || {}).courses || {})[c.id] || null, de: ((TR.de.data || {}).courses || {})[c.id] || null },
    page: courseLink(c.id)
  }))
};
const stepJson = (s, i, tr) => ({ step: i + 1, title: { en: s.t, fr: tr.fr && tr.fr[i] ? tr.fr[i][0] : null, de: tr.de && tr.de[i] ? tr.de[i][0] : null }, description: { en: s.d, fr: tr.fr && tr.fr[i] ? tr.fr[i][1] : null, de: tr.de && tr.de[i] ? tr.de[i][1] : null }, resources: s.res.map((id) => ({ id, title: byId[id].title, url: byId[id].url })) });
const pathsJson = {
  site: SITE,
  roadmap: D.roadmap.map((st) => ({
    level: st.level, title: st.title, duration: st.duration,
    steps: st.steps.map((s, i) => stepJson(s, i, { fr: (((TR.fr.data || {}).roadmap || {})[st.level] || [])[2], de: (((TR.de.data || {}).roadmap || {})[st.level] || [])[2] }))
  })),
  forwardDeployedEngineer: {
    roles: D.fde.roles.map((r) => ({ title: r.t, description: r.d })),
    pillars: D.fde.pillars.map((r) => ({ title: r.t, description: r.d })),
    steps: D.fde.path.map((s, i) => stepJson(s, i, { fr: ((TR.fr.data || {}).fde || {}).path, de: ((TR.de.data || {}).fde || {}).path }))
  }
};

/* ---------------- Markdown ---------------- */
const intro = `# AI Engineer Hub

> A free, curated gateway for software engineers who want to become AI engineers: LLMs, prompt engineering, RAG, agentic AI, the AI harness (tools, automation, ops), open & local models, evals, safety and the Forward Deployed Engineer (FDE) track. ${D.courses.length} links to external courses from ${Object.keys(D.providers).length} providers, sorted by level (beginner, intermediate, professional). Available in English, French and German.

The site only links to external resources; it hosts no course content. Original text is licensed CC BY 4.0.`;

const usage = `## How to use this site (for agents)

- Everything on the page is also available without JavaScript in the files below. Prefer them to scraping.
- Language: add \`?lang=fr\` or \`?lang=de\` to any page URL.
- Deep links to a filtered course list: \`${SITE}?topic=<topic>&level=<level>#courses\`. Other parameters: \`provider\`, \`format\`, \`cost\` (free | freemium | paid), \`q\` (search text).
  - Topics: ${Object.keys(D.topics).map((k) => `\`${k}\``).join(", ")}
  - Levels: \`beginner\`, \`intermediate\`, \`professional\`
  - Providers: ${Object.keys(D.providers).map((k) => `\`${k}\``).join(", ")}
- Highlight one resource: \`${SITE}?course=<id>#courses\` (ids are in api/courses.json).
- Open a concept explainer: \`${SITE}?concept=llm|rag|agents|harness#concepts\`.
- In the page, every course card is \`<article id="course-<id>">\` with \`data-level\` and \`data-topics\` attributes.`;

const files = `## Machine-readable data

- [Full catalog in Markdown](${SITE}llms-full.txt): every resource with description, plus the roadmap, the FDE path and the key concepts
- [All courses as JSON](${SITE}api/courses.json): id, title, url, provider, level, topics, format, cost, duration, prerequisites, descriptions in EN/FR/DE
- [Learning paths as JSON](${SITE}api/paths.json): the 3-stage roadmap and the 8-step FDE path, with linked resources`;

const sections = `## Site sections

- [Roadmap](${SITE}#roadmap): 3 stages from AI-literate developer to production AI engineer
- [Core concepts](${SITE}#concepts): LLMs, RAG, agentic AI and the AI harness, explained in plain words
- [Course library](${SITE}#courses): ${D.courses.length} filterable resources
- [By organization](${SITE}#providers): courses grouped by company and institution
- [Open & local models](${SITE}#local): why they matter and the key ideas; hands-on deployment is in the linked courses
- [Harness AI engineering](${SITE}#harness): the layers around the model (apps, automation, agents, tools, data, gateways, models, ops)
- [FDE track](${SITE}#fde): what a Forward Deployed Engineer does, skill pillars and learning path
- [Adaptive quiz](${SITE}#quiz): ${QN} questions that estimate your level and recommend courses
- [Stay up to date](${SITE}#updates): trends and news sources`;

const roadmapMd = D.roadmap.map((st) => `### ${st.title} (${D.levels[st.level].label}, ${st.duration})\n\n` +
  st.steps.map((s, i) => `${i + 1}. **${s.t}**: ${s.d} Resources: ${s.res.map(resLine).join(", ")}`).join("\n")).join("\n\n");
const fdeMd = `### Forward Deployed Engineer path\n\n` + D.fde.path.map((s, i) => `${i + 1}. **${s.t}**: ${s.d} Resources: ${s.res.map(resLine).join(", ")}`).join("\n");

const llmsTxt = [intro, usage, files, sections,
  "## Learning paths (summary)\n\n" + D.roadmap.map((st) => `- ${st.title}: ${st.steps.map((s) => s.t).join("; ")}`).join("\n") + `\n- Forward Deployed Engineer: ${D.fde.path.map((s) => s.t).join("; ")}`,
  "## Optional\n\n" + LEVELS.map((l) => `- [${D.levels[l].label} courses](${link(`?level=${l}#courses`)}): ${D.courses.filter((c) => c.level === l).length} resources`).join("\n") +
  "\n" + Object.entries(D.topics).map(([k, t]) => `- [${t.label}](${link(`?topic=${k}#courses`)}): ${D.courses.filter((c) => c.topics.includes(k)).length} resources`).join("\n")
].join("\n\n") + "\n";

const conceptsMd = C.concepts.map((c) => `### ${c.title}: ${c.tagline}\n\n${c.body.map(text).join("\n\n")}\n\nFlow: ${c.flow.join(" → ")} (${c.loop})\n\n${c.terms.map(([t, d]) => `- **${t}**: ${d}`).join("\n")}`).join("\n\n");
const localMd = `### Why open & local models matter\n\n${D.futureReasons.map((r) => `- **${r.t}**: ${r.d}`).join("\n")}\n\n### Key ideas\n\n${D.localConcepts.map((r) => `- **${r.t}**: ${r.d}`).join("\n")}\n\n### What runs where\n\n${D.hardwareTiers.map((h) => `- **${h.tier}** (${h.mem}): ${h.models}. Good for: ${h.use}`).join("\n")}\n\n### Open-weight model families\n\n${D.openModels.map((m) => `- [${m.family}](${m.url}) (${m.org}): ${m.sizes}. ${m.strengths}. License: ${m.license}`).join("\n")}`;
const stackMd = [...C.stack, C.stackOps].map((l) => `- **${l.t}**: ${l.d} Key concepts: ${l.concepts.join(", ")}.`).join("\n");
const catalogMd = LEVELS.map((l) => `### ${D.levels[l].label}: ${D.levels[l].desc}\n\n` + D.courses.filter((c) => c.level === l)
  .map((c) => `- [${c.title}](${c.url}) — ${meta(c)}. ${c.desc} (id: \`${c.id}\`)`).join("\n")).join("\n\n");

const llmsFull = [intro, usage,
  "## Learning paths\n\n" + roadmapMd + "\n\n" + fdeMd,
  "## Forward Deployed Engineering\n\n" + D.fde.roles.map((r) => `- **${r.t}**: ${r.d}`).join("\n") + "\n\nSkill pillars:\n\n" + D.fde.pillars.map((r) => `- **${r.t}**: ${r.d}`).join("\n"),
  "## Core concepts\n\n" + conceptsMd,
  "## The AI harness stack (top to bottom)\n\n" + stackMd,
  "## Open & local models\n\n" + localMd,
  `## Course catalog (${D.courses.length} resources)\n\n` + catalogMd,
  "## Trends\n\n" + D.trends.map((r) => `- **${r.t}**: ${r.d}`).join("\n"),
  "## Stay up to date\n\n" + D.updates.map((g) => `### ${g.cat}\n\n${g.items.map((i) => `- [${i.n}](${i.u}): ${i.d}`).join("\n")}`).join("\n\n")
].join("\n\n") + "\n";

/* ---------------- sitemap / robots ---------------- */
const urls = [SITE, SITE + "?lang=fr", SITE + "?lang=de", SITE + "llms.txt", SITE + "llms-full.txt", SITE + "api/courses.json", SITE + "api/paths.json"];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
  urls.map((u, i) => `  <url><loc>${esc(u)}</loc>${i < 3 ? ["en", "fr", "de"].map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(SITE + (l === "en" ? "" : "?lang=" + l))}"/>`).join("") : ""}</url>`).join("\n") + "\n</urlset>\n";
const robots = `# AI agents, crawlers and search engines are welcome.\n# Machine-readable summary: ${SITE}llms.txt\nUser-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`;

/* ---------------- index.html blocks ---------------- */
const ld = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": SITE + "#site", name: "AI Engineer Hub", url: SITE, inLanguage: ["en", "fr", "de"], description: "A curated gateway to learn AI engineering: courses by level and provider, concepts, open & local models, FDE track and an adaptive quiz." },
    { "@type": "ItemList", name: "AI engineering courses", numberOfItems: D.courses.length, itemListElement: D.courses.map((c, i) => ({
      "@type": "ListItem", position: i + 1,
      item: { "@type": "Course", name: c.title, url: c.url, description: c.desc, provider: { "@type": "Organization", name: prov(c) }, educationalLevel: D.levels[c.level].label, isAccessibleForFree: c.cost !== "paid", about: c.topics.map((t) => D.topics[t].label), coursePrerequisites: c.req.length ? c.req.map((r) => D.reqs[r].label) : "None" }
    })) }
  ]
};
const ldBlock = `<!-- AGENT-LD:START (generated by tools/build-agent-files.js) -->\n  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>\n  <!-- AGENT-LD:END -->`;
const catalogBlock = `<!-- AGENT-CATALOG:START (generated by tools/build-agent-files.js; shown only when JavaScript is off) -->
      <div class="prerender" id="staticCatalog">
        <p>Full catalog: <a href="llms-full.txt">llms-full.txt</a> · <a href="api/courses.json">api/courses.json</a> · <a href="api/paths.json">api/paths.json</a></p>
${LEVELS.map((l) => `        <h3>${esc(D.levels[l].label)}</h3>\n        <ul>\n${D.courses.filter((c) => c.level === l).map((c) => `          <li id="static-${esc(c.id)}"><a href="${esc(c.url)}">${esc(c.title)}</a> — ${esc(meta(c))}. ${esc(c.desc)}</li>`).join("\n")}\n        </ul>`).join("\n")}
      </div>
      <!-- AGENT-CATALOG:END -->`;
const replaceBlock = (html, name, block) => {
  const re = new RegExp(`<!-- AGENT-${name}:START[\\s\\S]*?<!-- AGENT-${name}:END -->`);
  if (!re.test(html)) throw new Error(`index.html: missing AGENT-${name} markers`);
  return html.replace(re, () => block);
};
let html = read("index.html");
html = replaceBlock(html, "LD", ldBlock);
html = replaceBlock(html, "CATALOG", catalogBlock);

/* ---------------- write / check ---------------- */
const out = {
  "llms.txt": llmsTxt, "llms-full.txt": llmsFull, "api/courses.json": JSON.stringify(coursesJson, null, 1) + "\n",
  "api/paths.json": JSON.stringify(pathsJson, null, 1) + "\n", "sitemap.xml": sitemap, "robots.txt": robots, "index.html": html
};
let stale = [];
for (const [f, content] of Object.entries(out)) {
  const p = path.join(ROOT, f);
  const cur = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null;
  if (cur === content) continue;
  if (CHECK) stale.push(f); else { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, content); console.log("wrote " + f); }
}
if (CHECK) { console.log(stale.length ? "Out of date: " + stale.join(", ") + "\nRun: node tools/build-agent-files.js" : "Agent files are up to date."); process.exit(stale.length ? 1 : 0); }
console.log(`${D.courses.length} courses · llms.txt ${(llmsTxt.length / 1024).toFixed(1)} KB · llms-full.txt ${(llmsFull.length / 1024).toFixed(1)} KB`);
