// Builds the final report (reports/Team1_Final_Report.docx) from data.json and reports/figures/report/*.png.
//   python reports/make_report_figures.py        (figures)
//   node reports/report_build/build_report.cjs    (needs the `docx` npm package; set NODE_PATH if it is installed elsewhere)
// Citations are written as [@key] or [@key1,key2] and numbered in order of first appearance (IEEE style).

const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, AlignmentType,
  BorderStyle, ShadingType, HeadingLevel, Footer, PageNumber, LevelFormat, ExternalHyperlink,
  Math: OMath, MathRun, MathFraction, MathSubScript, MathSuperScript, MathSum, TabStopType,
} = require("docx");

const ROOT = path.resolve(__dirname, "..", "..");
const FIG = path.join(ROOT, "reports", "figures", "report");
const D = JSON.parse(fs.readFileSync(path.join(__dirname, "data.json"), "utf8"));
const FONT = "Times New Roman";
const PAGE_W = 9360; // 6.5 in of text width, in DXA

// ---------------------------------------------------------------- references (IEEE)
const REFS = {
  ntsb1: 'National Transportation Safety Board, "Pacific Gas and Electric Company natural gas transmission pipeline rupture and fire, San Bruno, California, September 9, 2010," Pipeline Accident Report NTSB/PAR-11/01, Washington, DC, USA, 2011. [Online]. Available: https://www.ntsb.gov/investigations/AccidentReports/Reports/PAR1101.pdf',
  ntsb2: 'National Transportation Safety Board, "Natural gas pipeline rupture and fire near Carlsbad, New Mexico, August 19, 2000," Pipeline Accident Report NTSB/PAR-03/01, Washington, DC, USA, 2003. [Online]. Available: https://www.ntsb.gov/investigations/AccidentReports/Reports/PAR0301.pdf',
  cfr: 'Incident report, 49 C.F.R. § 191.15. [Online]. Available: https://www.ecfr.gov/current/title-49/subtitle-B/chapter-I/subchapter-D/part-191/section-191.15',
  phmsa: 'U.S. Department of Transportation, Pipeline and Hazardous Materials Safety Administration, "Gas distribution, gas gathering, gas transmission, hazardous liquids, liquefied natural gas (LNG), and underground natural gas storage (UNGS) incident data." [Online]. Available: https://www.phmsa.dot.gov/data-and-statistics/pipeline/gas-distribution-gas-gathering-gas-transmission-hazardous-liquids',
  sokolova: 'M. Sokolova and G. Lapalme, "A systematic analysis of performance measures for classification tasks," Inf. Process. Manage., vol. 45, no. 4, pp. 427–437, 2009.',
  tixier: 'A. J.-P. Tixier, M. R. Hallowell, B. Rajagopalan, and D. Bowman, "Automated content analysis for construction safety: A natural language processing system to extract precursors and outcomes from unstructured injury reports," Autom. Constr., vol. 62, pp. 45–56, 2016.',
  tanguy: 'L. Tanguy, N. Tulechki, A. Urieli, E. Hermann, and C. Raynal, "Natural language processing for aviation safety reports: From classification to interactive analysis," Comput. Ind., vol. 78, pp. 80–95, 2016.',
  brown: 'D. E. Brown, "Text mining the contributors to rail accidents," IEEE Trans. Intell. Transp. Syst., vol. 17, no. 2, pp. 346–355, 2016.',
  cho: 'K. Cho et al., "Learning phrase representations using RNN encoder–decoder for statistical machine translation," in Proc. EMNLP, 2014, pp. 1724–1734.',
  lstm: 'S. Hochreiter and J. Schmidhuber, "Long short-term memory," Neural Comput., vol. 9, no. 8, pp. 1735–1780, 1997.',
  bahdanau: 'D. Bahdanau, K. Cho, and Y. Bengio, "Neural machine translation by jointly learning to align and translate," in Proc. ICLR, 2015.',
  yang: 'Z. Yang, D. Yang, C. Dyer, X. He, A. Smola, and E. Hovy, "Hierarchical attention networks for document classification," in Proc. NAACL-HLT, 2016, pp. 1480–1489.',
  bojanowski: 'P. Bojanowski, E. Grave, A. Joulin, and T. Mikolov, "Enriching word vectors with subword information," Trans. Assoc. Comput. Linguist., vol. 5, pp. 135–146, 2017.',
  grave: 'E. Grave, P. Bojanowski, P. Gupta, A. Joulin, and T. Mikolov, "Learning word vectors for 157 languages," in Proc. LREC, 2018.',
  devlin: 'J. Devlin, M.-W. Chang, K. Lee, and K. Toutanova, "BERT: Pre-training of deep bidirectional transformers for language understanding," in Proc. NAACL-HLT, 2019, pp. 4171–4186.',
  howard: 'J. Howard and S. Ruder, "Universal language model fine-tuning for text classification," in Proc. ACL, 2018, pp. 328–339.',
  sun: 'C. Sun, X. Qiu, Y. Xu, and X. Huang, "How to fine-tune BERT for text classification?" in Proc. China Nat. Conf. Chinese Comput. Linguist. (CCL), LNCS vol. 11856, 2019, pp. 194–206.',
  lee: 'J. Lee, R. Tang, and J. Lin, "What would Elsa do? Freezing layers during transformer fine-tuning," arXiv:1911.03090, 2019.',
  jawahar: 'G. Jawahar, B. Sagot, and D. Seddah, "What does BERT learn about the structure of language?" in Proc. ACL, 2019, pp. 3651–3657.',
  reimers: 'N. Reimers and I. Gurevych, "Sentence-BERT: Sentence embeddings using Siamese BERT-networks," in Proc. EMNLP-IJCNLP, 2019, pp. 3982–3992.',
  japkowicz: 'N. Japkowicz and S. Stephen, "The class imbalance problem: A systematic study," Intell. Data Anal., vol. 6, no. 5, pp. 429–449, 2002.',
  chawla: 'N. V. Chawla, K. W. Bowyer, L. O. Hall, and W. P. Kegelmeyer, "SMOTE: Synthetic minority over-sampling technique," J. Artif. Intell. Res., vol. 16, pp. 321–357, 2002.',
  wei: 'J. Wei and K. Zou, "EDA: Easy data augmentation techniques for boosting performance on text classification tasks," in Proc. EMNLP-IJCNLP, 2019, pp. 6382–6388.',
  gemini_model: 'Gemini Team, Google, "Gemini: A family of highly capable multimodal models," arXiv:2312.11805, 2023.',
  gptoss: 'OpenAI, "Introducing gpt-oss," Aug. 2025. [Online]. Available: https://openai.com/index/introducing-gpt-oss/',
  qwen: 'Qwen Team, "Qwen3 technical report," arXiv:2505.09388, 2025.',
  gemini: 'Google, "Gemini API documentation." [Online]. Available: https://ai.google.dev/gemini-api/docs',
  groq: 'Groq, "GroqCloud documentation: Supported models." [Online]. Available: https://console.groq.com/docs/models',
  ft_hf: 'Meta AI, "facebook/fasttext-en-vectors," Hugging Face. [Online]. Available: https://huggingface.co/facebook/fasttext-en-vectors',
  kingma: 'D. P. Kingma and J. Ba, "Adam: A method for stochastic optimization," in Proc. ICLR, 2015.',
  loshchilov: 'I. Loshchilov and F. Hutter, "Decoupled weight decay regularization," in Proc. ICLR, 2019.',
  bert_hf: 'Google, "google-bert/bert-base-uncased," Hugging Face. [Online]. Available: https://huggingface.co/google-bert/bert-base-uncased',
  shap: 'S. M. Lundberg and S.-I. Lee, "A unified approach to interpreting model predictions," in Proc. NeurIPS, vol. 30, 2017, pp. 4765–4774.',
  streamlit: 'Streamlit, "Streamlit documentation." [Online]. Available: https://docs.streamlit.io',
  fastapi: 'S. Ramírez, "FastAPI documentation." [Online]. Available: https://fastapi.tiangolo.com',
  pytorch: 'A. Paszke et al., "PyTorch: An imperative style, high-performance deep learning library," in Proc. NeurIPS, vol. 32, 2019, pp. 8024–8035.',
  wolf: 'T. Wolf et al., "Transformers: State-of-the-art natural language processing," in Proc. EMNLP: Syst. Demonstrations, 2020, pp. 38–45.',
  sklearn: 'F. Pedregosa et al., "Scikit-learn: Machine learning in Python," J. Mach. Learn. Res., vol. 12, pp. 2825–2830, 2011.',
  gururangan: 'S. Gururangan, A. Marasović, S. Swayamdipta, K. Lo, I. Beltagy, D. Downey, and N. A. Smith, "Don\'t stop pretraining: Adapt language models to domains and tasks," in Proc. ACL, 2020, pp. 8342–8360.',
  beltagy: 'I. Beltagy, M. E. Peters, and A. Cohan, "Longformer: The long-document transformer," arXiv:2004.05150, 2020.',
};
const order = [];
function num(key) {
  if (!(key in REFS)) throw new Error("unknown reference " + key);
  if (!order.includes(key)) order.push(key);
  return order.indexOf(key) + 1;
}

// ---------------------------------------------------------------- text helpers
// Inline markup: **bold**, *italic*, [@a,b] citations.
function runs(text, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|~[^~]+~|\[@[a-z0-9_,]+\])/g;
  let last = 0, m;
  const push = (t, o = {}) => t && out.push(new TextRun({ text: t, font: FONT, ...base, ...o }));
  while ((m = re.exec(text))) {
    push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("**")) push(tok.slice(2, -2), { bold: true });
    else if (tok.startsWith("[@")) push("[" + tok.slice(2, -1).split(",").map(num).join("], [") + "]");
    else if (tok.startsWith("~")) push(tok.slice(1, -1), { subScript: true, italics: true });
    else push(tok.slice(1, -1), { italics: true });
    last = m.index + tok.length;
  }
  push(text.slice(last));
  return out;
}
let afterBreak = true; // LaTeX does not indent the first paragraph after a heading, equation, table or figure
function P(text, opts = {}) {
  const indent = opts.indent || (afterBreak || opts.noIndent ? undefined : { firstLine: 340 });
  afterBreak = false;
  return new Paragraph({ children: runs(text, opts.run || {}), alignment: opts.align || AlignmentType.JUSTIFIED,
    spacing: { after: 0, line: 240, ...(opts.spacing || {}) }, indent, ...(opts.para || {}) });
}
let h1n = 0, h2n = 0;
function H1(t) { afterBreak = true; if (t === "References") return new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: t, font: FONT })] });
  h1n += 1; h2n = 0; return new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: `${h1n}\u2003${t}`, font: FONT })] }); }
function H2(t) { afterBreak = true; h2n += 1; return new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: `${h1n}.${h2n}\u2003${t}`, font: FONT })] }); }
const BUL = (text) => new Paragraph({ children: runs(text), numbering: { reference: "bul", level: 0 }, alignment: AlignmentType.JUSTIFIED, spacing: { after: 40, line: 240 } });

// numbered display equations: centred maths, number at the right margin, like an IEEE paper
let eqN = 0;
const mr = (t) => new MathRun(t);
const msub = (x, s) => new MathSubScript({ children: [mr(x)], subScript: Array.isArray(s) ? s : [mr(s)] });
const mfrac = (n, d) => new MathFraction({ numerator: n, denominator: d });
const msum = (lo, hi, body) => new MathSum({ children: body, subScript: lo ? [mr(lo)] : undefined, superScript: hi ? [mr(hi)] : undefined });
function eq(parts) {
  eqN += 1;
  afterBreak = true;
  return new Paragraph({ spacing: { before: 60, after: 100 }, keepLines: true,
    tabStops: [{ type: TabStopType.CENTER, position: PAGE_W / 2 }, { type: TabStopType.RIGHT, position: PAGE_W }],
    children: [new TextRun({ text: "\t", font: FONT }), new OMath({ children: parts }), new TextRun({ text: `\t(${eqN})`, font: FONT })] });
}
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

let figN = 0, tabN = 0;
function figure(file, caption, widthIn = 6.5) {
  const buf = fs.readFileSync(path.join(FIG, file));
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  const px = Math.round(widthIn * 96);
  figN += 1;
  afterBreak = true;
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 40 }, keepNext: true,
      children: [new ImageRun({ type: "png", data: buf, transformation: { width: px, height: Math.round((px * h) / w) },
        altText: { title: `Figure ${figN}`, description: caption, name: file } })] }),
    new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 140, line: 240 },
      indent: { left: 360, right: 360 }, children: runs(`**Figure ${figN}:** ${caption}`, { size: 19 }) }),
  ];
}

const border = { style: BorderStyle.SINGLE, size: 4, color: "999999" };
const borders = { top: border, bottom: border, left: border, right: border };
function cell(text, width, o = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA }, borders,
    shading: o.head ? { fill: "E7E6E6", type: ShadingType.CLEAR, color: "auto" } : o.fill ? { fill: o.fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 30, bottom: 30, left: 60, right: 60 },
    children: [new Paragraph({ alignment: o.left ? AlignmentType.LEFT : AlignmentType.CENTER, spacing: { after: 0, line: 228 }, keepNext: true, keepLines: true,
      children: runs(String(text), { size: o.size || 17, bold: !!o.head || !!o.bold }) })],
  });
}
function table(caption, header, rows, widths, opts = {}) {
  tabN += 1;
  afterBreak = true;
  const total = widths.reduce((a, b) => a + b, 0);
  const mk = (r, head) => new TableRow({ tableHeader: head, cantSplit: true,
    children: r.map((c, i) => {
      const o = typeof c === "object" && c !== null ? c : { t: c };
      return cell(o.t, widths[i], { head, left: i === 0, bold: o.b, fill: o.fill, size: opts.size });
    }) });
  return [
    new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { before: 160, after: 80 }, keepNext: true, indent: { left: 360, right: 360 },
      children: runs(`**Table ${tabN}:** ${caption}`, { size: 19 }) }),
    new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: widths, alignment: AlignmentType.CENTER,
      rows: [mk(header, true), ...rows.map((r) => mk(r, false))] }),
    new Paragraph({ spacing: { after: 60 }, children: [] }),
  ];
}
const f3 = (x) => x.toFixed(3);
// macro- and micro-average rows for a per-class table; each entry of `runs` is {P, R, F1, acc} for one column group
function avgRows(runs) {
  const macro = [{ t: "Macro average", b: true }, 458], micro = [{ t: "Micro average", b: true }, 458];
  for (const r of runs) {
    macro.push({ t: f3(r.P), fill: "E7E6E6" }, { t: f3(r.R), fill: "E7E6E6" }, { t: f3(r.F1), b: true, fill: "E7E6E6" });
    micro.push({ t: f3(r.acc), fill: "E7E6E6" }, { t: f3(r.acc), fill: "E7E6E6" }, { t: f3(r.acc), b: true, fill: "E7E6E6" });
  }
  return [macro, micro];
}
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const CAUSES = ["Equipment failure", "Corrosion failure", "Material failure of pipe or weld", "Excavation damage",
  "Natural force damage", "Other outside force damage", "Other incident cause", "Incorrect operation"];

// ---------------------------------------------------------------- content
const body = [];
body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 240, after: 120 },
  children: [new TextRun({ text: "Classifying Gas Transmission and Gathering Pipeline Incident Causes Using BiGRU, BiLSTM with Attention, and BERT-base", font: FONT, size: 34, bold: true })] }));
body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 },
  children: [new TextRun({ text: "Final Project Report", font: FONT, size: 24 })] }));
body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 },
  children: [new TextRun({ text: "Sakina Saifuddin\u2003\u2003Muhammad Murtaza\u2003\u2003Parva Shah", font: FONT, size: 24 })] }));
body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 },
  children: [new TextRun({ text: "Team 1, EDS 6352 Natural Language Processing, University of Houston", font: FONT, size: 22 })] }));
body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 },
  children: [new TextRun({ text: "Fall 2026", font: FONT, size: 22 })] }));
body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 300 },
  children: [new TextRun({ text: "Project website: ", font: FONT, size: 22 }), new ExternalHyperlink({ link: "https://momentofgroundtruth.netlify.app",
    children: [new TextRun({ text: "https://momentofgroundtruth.netlify.app", font: FONT, size: 22, style: "Hyperlink" })] })] }));
body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [new TextRun({ text: "Abstract", font: FONT, size: 22, bold: true })] }));
body.push(P("Operators of U.S. gas transmission and gathering pipelines must file an incident report that describes, in free text, what happened, and that assigns one of eight cause categories. We predict the cause from the narrative alone. Using 3,044 public PHMSA incident narratives, we compare a bidirectional GRU and a bidirectional LSTM with additive attention, both over frozen FastText embeddings, with bert-base-uncased used as a frozen encoder under a linear classification head. Each model is trained under two class-imbalance strategies: class-weighted cross-entropy (Experiment 1) and oversampling with 681 validated, LLM-generated training narratives (Experiment 2). On 458 held-out test narratives, frozen BERT with mean pooling scored the highest macro-F1 of the three original models (0.553; accuracy 0.603), and mean pooling beat BERT's [CLS] pooler output by 0.248 macro-F1. We also trained BERT's last encoder layer together with the head. Over three random seeds, this raised macro-F1 from 0.524 ± 0.014 to 0.599 ± 0.009 in Experiment 1 and from 0.503 ± 0.023 to 0.591 ± 0.015 in Experiment 2, with accuracy, macro precision and macro recall all rising by 7–10 points. Synthetic oversampling did not reliably improve macro-F1. The residual categories *other incident cause* and *incorrect operation* remain the hardest to recognise.", { run: { size: 22 }, indent: { left: 720, right: 720 } }));
body.push(P("**Keywords:** text classification, BERT, partial fine-tuning, class imbalance, data augmentation, incident reports, pipeline safety.", { run: { size: 22 }, indent: { left: 720, right: 720 }, spacing: { before: 120, after: 120 } }));

// 1. Introduction
body.push(H1("Introduction"));
body.push(P("Gas transmission pipeline failures are rare, but their consequences can be severe. The 2010 rupture in San Bruno, California, killed 8 people, injured 58 and destroyed 38 homes; the investigation traced it to a defective seam weld [@ntsb1]. In 2000, a rupture near Carlsbad, New Mexico, caused by severe internal corrosion, killed 12 people [@ntsb2]. After every reportable incident, the operator must submit a report to the Pipeline and Hazardous Materials Safety Administration (PHMSA) within 30 days of discovery [@cfr], and PHMSA publishes these reports as open data [@phmsa]. Each report contains a structured *CAUSE* field with one of eight categories and a free-text *NARRATIVE* written by the operator."));
body.push(P("**Problem statement.** Given the cleaned narrative of a gas transmission or gathering incident, predict which of the eight cause categories was assigned to it. This is a single-label, eight-class text classification problem with marked class imbalance: the largest class (equipment failure, 787 reports) is 4.8 times the size of the smallest (incorrect operation, 165). A reliable classifier could check whether a narrative is consistent with its coded cause, help analysts triage thousands of reports, and support cause-specific trend analysis. Because a model can reach high accuracy by favouring the common causes, we use macro-averaged F1, which weights every class equally [@sokolova], as the primary metric and report per-class precision, recall and F1 throughout."));
body.push(H2("Related Work"));
body.push(P("**NLP for safety and incident reports.** Free-text safety reports have been mined in several industries. Tixier *et al.* built a rule-based NLP system that extracts injury precursors and outcomes from unstructured construction reports, showing that narratives carry causal information that coded fields miss [@tixier]. Tanguy *et al.* classified aviation safety reports into event categories with supervised learning and used the classifiers to support interactive analysis by safety experts [@tanguy]. Brown applied text mining to railway accident narratives to identify contributors to accidents [@brown]. These studies rely mainly on hand-built rules or sparse lexical features; we compare neural sequence encoders and a pretrained transformer on pipeline incident narratives."));
body.push(P("**Recurrent encoders and attention.** Gated recurrent units (GRUs) [@cho] and long short-term memory networks (LSTMs) [@lstm] are standard sequence encoders for text classification. Additive attention, introduced for machine translation by Bahdanau *et al.* [@bahdanau], lets a model weight the hidden states that matter most; Yang *et al.* showed that attention-based pooling improves document classification and makes the important words inspectable [@yang]. Both of our recurrent models use FastText embeddings, whose subword character n-grams give vectors to rare and misspelled technical words [@bojanowski], [@grave]."));
body.push(P("**Pretrained transformers and partial fine-tuning.** BERT is pretrained on large unlabelled corpora and can be used either as a frozen feature extractor or fine-tuned end to end [@devlin]. Fine-tuning does not have to update every layer. Howard and Ruder proposed gradual unfreezing and discriminative learning rates, training the top of the network first and with different rates per layer [@howard]. Sun *et al.* found that the top layers of BERT are the most useful for text classification and that layer-wise learning rates help [@sun], and Lee *et al.* reported that much of the benefit of fine-tuning is retained when a large share of the lower layers stays frozen [@lee]. Probing studies indicate that lower BERT layers encode surface and syntactic features while upper layers encode more task-relevant semantic information [@jawahar]. How token vectors are pooled into one vector also matters: Reimers and Gurevych found that averaging token embeddings gives better sentence representations than the [CLS] token [@reimers]."));
body.push(P("**Class imbalance.** Imbalance degrades classifiers mainly on the minority classes [@japkowicz]. The two common remedies are cost-sensitive learning, which weights the loss, and resampling. Synthetic oversampling such as SMOTE interpolates new minority examples in feature space [@chawla], and text-specific augmentation edits existing sentences [@wei]; large language models now make it possible to generate whole new narratives, which we evaluate here."));
body.push(P("**Contributions.** (i) A leakage-free comparison of three encoders under two imbalance strategies on one shared split; (ii) an analysis of how pooling affects frozen BERT; (iii) fine-tuning of BERT's last encoder layer, evaluated over three seeds; and (iv) a per-class analysis of what the models get right and wrong."));

// 2. Dataset
body.push(H1("Dataset"));
body.push(P("We use the PHMSA Gas Transmission and Gathering incident data published by the U.S. Department of Transportation [@phmsa] and available at https://www.phmsa.dot.gov/data-and-statistics/pipeline/gas-distribution-gas-gathering-gas-transmission-hazardous-liquids. The 2010–present file has 623 fields; we kept six (REPORT_NUMBER, IYEAR, NAME, CAUSE, CAUSE_DETAILS and NARRATIVE). To enlarge the dataset we merged the compatible 2002–2009 historical file and mapped its older cause labels onto the eight current categories. The final dataset has **3,044 reports**, none with an empty narrative, spanning incident years 2001–2026 (one 2001 incident was discovered in 2002; 2026 is a partial year). Only NARRATIVE is used as model input. CAUSE_DETAILS, the sub-cause, was kept for auditing only, because it would reveal the label."));
body.push(P("**Cleaning.** HTML entities were unescaped, HTML tags and Excel carriage-return artifacts removed, whitespace normalised and all text lowercased; 3,039 of the 3,044 narratives were written entirely in capitals. Stop words, punctuation and numbers were kept, because values such as pressures and mile posts can carry meaning. Narratives have a median of 136 words (mean 167, maximum 698) and a median of 179 BERT WordPiece tokens; 194 narratives (6.4%) exceed BERT's 512-token limit and are truncated."));
body.push(P("**Split.** We made one stratified 70/15/15 split with seed 42 and shared it across all models and experiments. Identical narratives (three duplicate groups) were kept within one split, so no text crosses train, validation and test. Table 1 shows the class distribution, which is the same in every split."));
{
  const tot = [787, 657, 372, 362, 301, 210, 190, 165], tr = [551, 460, 260, 253, 211, 147, 133, 115],
    va = [118, 98, 55, 54, 45, 32, 29, 25], te = [118, 99, 57, 55, 45, 31, 28, 25], syn = [0, 0, 40, 47, 89, 153, 167, 185];
  const rows = CAUSES.map((c, i) => [c, tot[i], tr[i], va[i], te[i], syn[i] ? "+" + syn[i] : "0", (2130 / (8 * tr[i])).toFixed(2)]);
  rows.push([{ t: "Total", b: true }, { t: "3,044", b: true }, { t: "2,130", b: true }, { t: "456", b: true }, { t: "458", b: true }, { t: "+681", b: true }, ""]);
  body.push(...table("Class distribution of the 3,044 narratives, the synthetic training rows added in Experiment 2, and the Experiment 1 class weights.",
    ["Cause", "Total", "Train", "Val", "Test", "Synthetic (Exp 2)", "Weight (Exp 1)"], rows, [2900, 900, 900, 800, 800, 1700, 1360]));
}
body.push(P("**Synthetic narratives (Experiment 2).** For the six causes with fewer than 300 training rows, we generated new training narratives with large language models. Each prompt showed three randomly chosen *training* narratives of the target cause and asked for one new narrative in the same style. We used gemini-3.5-flash [@gemini_model] through the Gemini API [@gemini] (16 rows) and gpt-oss-120b and gpt-oss-20b [@gptoss] and qwen3.8-27b [@qwen] through the Groq API [@groq] (665 rows), because free-tier daily limits prevented any single model from writing all of them. A generated narrative was rejected and regenerated unless it was lowercase, at least 50 words long, not an exact copy of an existing narrative, and did not name the cause. Automatic checks then confirmed that every class has at least 300 training rows and that no validation or test narrative appears in training, and a sample was reviewed by hand. The result is 681 synthetic rows and a training set of 2,811 narratives; validation and test remain entirely real and unchanged."));

// 3. Methodology
body.push(H1("Methodology"));
body.push(H2("Experimental Protocol"));
body.push(P("Every model is trained twice. **Experiment 1** trains on the 2,130 real training narratives with class-weighted cross-entropy. The weight of class *c* is", { para: { keepNext: true } }));
body.push(eq([msub("w", "c"), mr(" = "), mfrac([mr("N")], [mr("K "), msub("n", "c")]), mr(",   c = 1, …, K")]));
body.push(P("where *N* = 2,130 is the number of training narratives, *K* = 8 the number of classes and *n*~c~ the training narratives of class *c* (Table 1). A mistake on incorrect operation therefore costs 4.8 times as much as one on equipment failure. For a mini-batch ℬ with true labels *y*~i~ and predicted probabilities *p*~i,yi~, the loss is the weighted mean", { para: { keepNext: true } }));
body.push(eq([mr("ℒ = −"), mfrac([msum("i∈ℬ", null, [msub("w", [msub("y", "i")]), mr(" log "), msub("p", [mr("i, "), msub("y", "i")])])], [msum("i∈ℬ", null, [msub("w", [msub("y", "i")])])])]));
body.push(P("**Experiment 2** trains on the 2,811-row augmented set with the same loss but all weights equal to one. In both experiments, training stops early when validation macro-F1 has not improved for five epochs, the checkpoint with the best validation macro-F1 is kept, and that checkpoint is evaluated once on the test set. With *TP*~c~, *FP*~c~ and *FN*~c~ the true positives, false positives and false negatives of class *c*, we report per-class precision, recall and F1,", { para: { keepNext: true } }));
body.push(eq([msub("P", "c"), mr(" = "), mfrac([msub("TP", "c")], [msub("TP", "c"), mr(" + "), msub("FP", "c")]), mr(",   "),
  msub("R", "c"), mr(" = "), mfrac([msub("TP", "c")], [msub("TP", "c"), mr(" + "), msub("FN", "c")]), mr(",   "),
  msub("F1", "c"), mr(" = "), mfrac([mr("2 "), msub("P", "c"), mr(" "), msub("R", "c")], [msub("P", "c"), mr(" + "), msub("R", "c")])]));
body.push(P("and summarise them with micro averages, which pool the counts over all classes and for single-label data all equal accuracy, and with macro averages, the unweighted means over the eight classes, of which macro-F1 is the primary metric:", { para: { keepNext: true } }));
body.push(eq([msub("F1", "macro"), mr(" = "), mfrac([mr("1")], [mr("K")]), msum("c=1", "K", [msub("F1", "c")])]));
body.push(H2("BiGRU with FastText"));
body.push(P("The baseline reads each narrative (truncated to 300 word tokens, vocabulary of the 50,000 most frequent training words) through frozen 300-dimensional FastText English vectors [@grave], [@ft_hf]. Two stacked bidirectional GRU layers [@cho] with 128 units per direction and dropout 0.3 between layers produce a 256-dimensional state per token; a masked mean over real tokens gives one vector per narrative, and a linear layer maps it to the eight classes (628,744 trainable parameters). It is trained with Adam [@kingma] (learning rate 10⁻³, batch 32, gradient-norm clipping at 5, up to 30 epochs)."));
body.push(H2("BiLSTM with Additive Attention"));
body.push(P("The second model uses the same frozen FastText embeddings, vocabulary and length limit, followed by a two-layer bidirectional LSTM [@lstm] with 128 units per direction. Instead of averaging, additive attention [@bahdanau], [@yang] scores each hidden state *h*~t~, normalises the scores with a softmax restricted to real tokens (mask *m*~t~ = 1) and returns their weighted sum *v*:", { para: { keepNext: true } }));
body.push(eq([msub("e", "t"), mr(" = "), new MathSuperScript({ children: [mr("q")], superScript: [mr("⊤")] }), mr(" tanh(W "), msub("h", "t"), mr(" + b),   "),
  msub("α", "t"), mr(" = "), mfrac([msub("m", "t"), mr(" exp("), msub("e", "t"), mr(")")], [msum("j", null, [msub("m", "j"), mr(" exp("), msub("e", "j"), mr(")")])]), mr(",   v = "),
  msum("t", null, [msub("α", "t"), mr(" "), msub("h", "t")])]));
body.push(P("Dropout of 0.3 and a linear layer map *v* to the class scores (903,688 trainable parameters). It is trained with AdamW [@loshchilov] (learning rate 10⁻³, batch 32, gradient-norm clipping at 1, up to 30 epochs). The sizes and training budget match the BiGRU, so the comparison isolates the LSTM cell and the attention pooling, although the optimiser and clipping threshold differ slightly."));
body.push(H2("Frozen BERT with a Linear Head"));
body.push(P("The third model uses bert-base-uncased (12 layers, hidden size 768, 12 attention heads, about 110 million parameters) [@devlin], [@bert_hf] as a frozen encoder: all of its weights are fixed and it runs in evaluation mode, so dropout is off. Narratives are tokenised into at most 512 WordPiece tokens. We compare two ways of turning the token vectors into one 768-dimensional narrative vector: BERT's *pooler output*, which passes the [CLS] vector through a pooling layer pretrained for next-sentence prediction, and *masked mean pooling* over the final vectors *h*~t~ of all real tokens,", { para: { keepNext: true } }));
body.push(eq([mr("v = "), mfrac([msum("t", null, [msub("m", "t"), mr(" "), msub("h", "t")])], [msum("t", null, [msub("m", "t")])])]));
body.push(P("the same pooling the BiGRU applies to its hidden states. A single linear layer (768 × 8 + 8 = 6,152 trainable parameters) then predicts the cause, which amounts to multinomial logistic regression on fixed BERT features. Because only this small layer learns, we use a relatively high learning rate: AdamW, 2 × 10⁻³, batch 16, up to 20 epochs."));
body.push(H2("Fine-Tuning BERT's Last Encoder Layer"));
body.push(P("To test whether adapting part of the encoder improves accuracy, precision, recall and macro-F1, we unfroze **layer 12**, BERT's last encoder layer, directly below the classification head, and trained it together with the head, keeping the embeddings and layers 1–11 frozen. This raises the number of trainable parameters from 6,152 to 7,094,024 (7,087,872 in layer 12). Following the idea of discriminative learning rates [@howard], [@sun], layer 12 uses a small fine-tuning rate of 2 × 10⁻⁵, in the range recommended for BERT [@devlin], while the head keeps 2 × 10⁻³. Dropout is active in layer 12 during training. Pooling (mean), data, batch size, epochs and early stopping are unchanged."));
body.push(P("Because the frozen layers run without dropout, their output is identical in every epoch, so we cached the layer-11 states once and trained layer 12 and the head on them; applying layer 12 to the cache reproduces the full model's output exactly (maximum absolute difference 0.0). We repeated the comparison with seeds 42, 1 and 7, rerunning the frozen baseline through the same code, cache and seeds so that each pair differs only in which weights are trained. This rerun shuffles batches with a different random generator from the original frozen run, so its scores differ from those in Section 4.1."));
body.push(H2("Model Diagrams and Implementation"));
body.push(P("Figure 1 shows the four architectures and Table 2 lists their hyperparameters. All models were implemented in PyTorch [@pytorch], with BERT loaded through Hugging Face Transformers [@wolf] and metrics computed with scikit-learn [@sklearn]. The transformer runs used a Google Colab T4 GPU. Code, data splits and all results are available at https://github.com/sakina-saifuddin/MomentOfGroundTruth."));
body.push(...table("Hyperparameters of the four models.",
  ["", "BiGRU", "BiLSTM + attention", "Frozen BERT", "BERT, last layer trained"],
  [
    ["Input / encoder", "FastText 300-d (frozen)", "FastText 300-d (frozen)", "bert-base-uncased (frozen)", "bert-base-uncased, layer 12 trained"],
    ["Max length", "300 words", "300 words", "512 WordPiece", "512 WordPiece"],
    ["Sequence layers", "2 × BiGRU, 128/dir", "2 × BiLSTM, 128/dir", "12 × transformer", "12 × transformer"],
    ["Pooling", "Masked mean", "Additive attention", "Mean (or [CLS] pooler)", "Mean"],
    ["Trainable parameters", "628,744", "903,688", "6,152", "7,094,024"],
    ["Optimiser, learning rate", "Adam, 1e-3", "AdamW, 1e-3", "AdamW, 2e-3", "AdamW, 2e-5 layer / 2e-3 head"],
    ["Batch, max epochs, patience", "32, 30, 5", "32, 30, 5", "16, 20, 5", "16, 20, 5"],
    ["Dropout, grad clip", "0.3, 5", "0.3, 1", "none (frozen), none", "0.1 in layer 12, none"],
    ["Seeds", "42", "42", "42", "42, 1, 7"],
  ].map((r) => r.map((c, i) => (i === 0 ? { t: c, b: true } : c))), [2060, 1700, 1700, 1800, 2100], { size: 16 }));
body.push(...figure("fig1_architectures.png", "Architectures of the four models. Coloured boxes with a black border are trained; grey boxes are frozen. Hyperparameters are listed under each model.", 6.0));
body.push(H2("Application and Deployment"));
body.push(P("The project also packages a trained model as an interactive Streamlit application [@streamlit]. A user pastes an incident narrative, or picks one of eight held-out test reports, and the app applies the same cleaning, returns the predicted cause with the probability of every class, and explains the prediction with SHAP [@shap]. A partition explainer with a text masker hides word segments and measures how the predicted class's probability changes, using up to 250 model evaluations per narrative, so the words that pushed the model towards its answer are highlighted. Further tabs present the data, the models and the results. The app uses frozen BERT with mean pooling and a linear head trained with the Experiment 1 settings; because it retrains this 6,152-parameter head locally from cached BERT features, its test scores (accuracy 0.579, macro-F1 0.522) are close to, but not identical with, the Colab run in Table 3. The same model is exposed as a JSON prediction API built with FastAPI [@fastapi], and setup scripts prepare an Oracle Cloud Infrastructure virtual machine to serve both. The project website (https://momentofgroundtruth.netlify.app) hosts the presentation and an audience game in which people classify a held-out test narrative and compare their answers with the model's."));

// 4. Results
body.push(H1("Results"));
body.push(H2("Overall Comparison"));
{
  const O = D.overall;
  const rows = [];
  const label = { BiGRU: "BiGRU", BiLSTM: "BiLSTM + attention", BERTpool: "Frozen BERT, [CLS] pooler", BERT: "Frozen BERT, mean pooling", Last: "BERT, last layer trained" };
  const params = { BiGRU: "628,744", BiLSTM: "903,688", BERTpool: "6,152", BERT: "6,152", Last: "7,094,024" };
  const best = {}; for (const f of ["acc", "P", "R", "F1"]) best[f] = Math.max(...Object.values(O).map((r) => r[f]));
  for (const m of ["BiGRU", "BiLSTM", "BERTpool", "BERT", "Last"]) for (const e of ["E1", "E2"]) {
    const r = O[`${m}_${e}`];
    const bf = (f) => ({ t: f3(r[f]), b: r[f] === best[f] });
    rows.push([label[m], e === "E1" ? "1" : "2", params[m], bf("acc"), bf("P"), bf("R"), bf("F1"), `${f3(r.val)} (${r.epoch})`]);
  }
  body.push(P("Table 3 reports the test scores of every run. Among the three original models, frozen BERT with mean pooling scored the highest macro-F1 (0.553 in Experiment 1) and the highest accuracy (0.603), ahead of the BiLSTM with attention (0.535) and the BiGRU (0.468 and 0.475). The choice of pooling had the largest effect of any design decision: with the [CLS] pooler output, the same frozen BERT and head reached only 0.305 and 0.321 macro-F1, so mean pooling added 0.248 and 0.210. Training BERT's last layer gave the best runs overall (0.594 and 0.584 macro-F1, seed 42) and the highest validation macro-F1 (0.653), reached at epoch 5."));
  body.push(...table("Test results on the 458 held-out narratives (seed 42). P and R are macro averages; the best value in each column is in bold. The last column is the best validation macro-F1 and the epoch at which it was reached.",
    ["Model", "Exp", "Trainable params", "Accuracy", "Macro-P", "Macro-R", "Macro-F1", "Best val F1 (epoch)"], rows,
    [2500, 500, 1240, 960, 960, 960, 960, 1280]));
}
body.push(H2("Per-Class Precision, Recall and F1"));
{
  const C = D.per_class, ms = ["BiGRU_E1", "BiLSTM_E1", "BERT_E1", "Last_E1"];
  const rows = CAUSES.map((c, i) => {
    const bestF = Math.max(...ms.map((m) => C[m].F1[i]));
    const r = [c, C.BERT_E1.support[i]];
    for (const m of ms) r.push(f3(C[m].P[i]), f3(C[m].R[i]), { t: f3(C[m].F1[i]), b: C[m].F1[i] === bestF, fill: "F2F2F2" });
    return r;
  });
  body.push(P("Table 4 gives per-class precision, recall and F1 for Experiment 1, and Figure 2 shows per-class F1 for every run. The classes fall into three groups. **Excavation damage** is the easiest cause for every model in Experiment 1 (F1 0.77–0.83): its narratives name a third party and digging equipment such as a backhoe or trackhoe, and BiGRU precision reaches 0.886. **Corrosion** and **equipment failure** form a middle group (F1 0.59–0.80). The BiLSTM had the best corrosion precision of the original models (0.805), and training BERT's last layer lifted corrosion F1 from 0.677 to 0.802, with recall rising from 0.687 to 0.818. The residual classes are the hardest. **Other incident cause** stays between 0.11 and 0.28 F1 for every model in Experiment 1, and its precision never exceeds 0.28, meaning most narratives predicted as this class belong to another cause. **Incorrect operation** peaks at 0.436 F1 with frozen BERT; for seed 42 it is the one class where training the last layer lowered F1 (to 0.353), mainly through lower recall (0.48 to 0.36), although this does not hold on average over seeds (Section 4.3)."));
  body.push(P("Precision and recall often move in opposite directions. Frozen BERT predicts *material failure of pipe or weld* generously: its recall (0.596) is much higher than its precision (0.378), so this class absorbs errors from corrosion and equipment failure. Training the last layer raised its precision to 0.486 at the same recall (0.596). For *natural force damage*, frozen BERT is precise (0.733) but misses half of the cases (recall 0.489). For *other outside force damage*, training the last layer improved both precision (0.583 to 0.655) and recall (0.452 to 0.613), raising F1 by 0.124. Figure 2 also shows why the [CLS] pooler output scored so low: it reaches only 0.39–0.40 F1 on excavation damage, which every other model handles at 0.735 or higher, and 0.000 on other incident cause in both experiments."));
  rows.push(...avgRows(ms.map((m) => D.overall[m])));
  body.push(...table("Per-class test precision (P), recall (R) and F1 in Experiment 1, with macro averages (unweighted mean over the eight causes) and micro averages (pooled over all 458 narratives, which for single-label data equal accuracy). Grey cells are F1; the best per-class F1 is in bold. BERT models use mean pooling; the last-layer run uses seed 42.",
    ["Cause", "n", "BiGRU P", "R", "F1", "BiLSTM P", "R", "F1", "Frozen BERT P", "R", "F1", "Last layer P", "R", "F1"],
    rows, [1980, 420, 580, 580, 580, 580, 580, 580, 580, 580, 580, 580, 580, 580], { size: 15 }));
}
{
  const C = D.per_class, ms = ["BiGRU_E2", "BiLSTM_E2", "BERT_E2", "Last_E2"];
  const rows = CAUSES.map((c, i) => {
    const bestF = Math.max(...ms.map((m) => C[m].F1[i]));
    const r = [c, C.BERT_E2.support[i]];
    for (const m of ms) r.push(f3(C[m].P[i]), f3(C[m].R[i]), { t: f3(C[m].F1[i]), b: C[m].F1[i] === bestF, fill: "F2F2F2" });
    return r;
  });
  body.push(P("Table 5 gives the same breakdown for Experiment 2, where every class had at least 300 training narratives. Adding synthetic narratives did **not** raise recall on the classes they were written for. For *other incident cause*, recall fell for every model, from 0.143–0.429 in Experiment 1 to 0.036–0.214, and for *incorrect operation* it fell or stayed equal (0.12–0.36 against 0.32–0.48). The BiGRU became conservative on the minority classes (*other outside force damage*: precision 0.727, recall 0.258; incorrect operation: 0.500 and 0.120) and gained mainly on large real classes (corrosion recall 0.848). The BiLSTM nearly lost *other incident cause* (precision 0.050, recall 0.036). The last-layer model was the most robust: it had the best F1 on seven of eight causes (all but material failure), with corrosion precision of 0.859 and incorrect-operation F1 of 0.429. The gap between micro-F1 and macro-F1, a measure of how much accuracy rests on the frequent classes, is 3–6 points for every Experiment 1 run but widens in Experiment 2, most for the BiGRU (0.600 against 0.475)."));
  rows.push(...avgRows(ms.map((m) => D.overall[m])));
  body.push(...table("Per-class test precision (P), recall (R) and F1 in Experiment 2 (synthetic oversampling), with macro and micro averages as in Table 4. Grey cells are F1; the best per-class F1 is in bold. BERT models use mean pooling; the last-layer run uses seed 42.",
    ["Cause", "n", "BiGRU P", "R", "F1", "BiLSTM P", "R", "F1", "Frozen BERT P", "R", "F1", "Last layer P", "R", "F1"],
    rows, [1980, 420, 580, 580, 580, 580, 580, 580, 580, 580, 580, 580, 580, 580], { size: 15 }));
}
body.push(...figure("fig3_per_class_f1.png", "Per-class test F1 for every model and experiment, including frozen BERT with the [CLS] pooler output (last-layer runs use seed 42). Darker green is better."));
body.push(H2("Last-Layer Fine-Tuning over Three Seeds"));
{
  const S = D.seeds, seeds = [42, 1, 7];
  const get = (mode, e, f) => seeds.map((s) => S[`${mode}_${e}_${s}`][f]);
  const rows = [];
  for (const [e, lab] of [["experiment_a", "1"], ["experiment_b", "2"]]) {
    for (const [mode, name] of [["frozen", "Frozen BERT"], ["last_layer", "Last layer trained"]]) {
      rows.push([name, lab, ...["acc", "P", "R", "F1"].map((f) => {
        const v = get(mode, e, f); return { t: `${f3(mean(v))} ± ${f3(sd(v))}`, b: mode === "last_layer" };
      }), get(mode, e, "F1").map(f3).join(" / ")]);
    }
    rows.push([{ t: "Change", b: true }, lab, ...["acc", "P", "R", "F1"].map((f) => "+" + ((mean(get("last_layer", e, f)) - mean(get("frozen", e, f))) * 100).toFixed(1) + " pts"),
      seeds.map((_, i) => "+" + f3(get("last_layer", e, "F1")[i] - get("frozen", e, "F1")[i])).join(" / ")]);
  }
  body.push(P("Table 6 and Figure 3 compare the frozen baseline and the last-layer model over seeds 42, 1 and 7. Training the last layer improved **every metric in both experiments**. In Experiment 1, macro-F1 rose from 0.524 ± 0.014 to 0.599 ± 0.009 (+7.5 points), accuracy from 0.574 to 0.655 (+8.2), macro precision by 7.4 points and macro recall by 7.1 points. In Experiment 2 the gains were larger: +8.8 points macro-F1, +9.5 accuracy and +9.7 macro recall. The last-layer model won on all six seed–experiment pairs, by 0.059 to 0.105 macro-F1, and its weakest run (0.582) still beat the best frozen run (0.535). These gains are several times larger than the seed-to-seed standard deviation (0.009–0.023)."));
  body.push(...table("Frozen BERT versus BERT with its last layer trained: test scores as mean ± standard deviation over seeds 42, 1 and 7 (mean pooling, identical code and cached layer-11 states). The last column lists macro-F1 for each seed.",
    ["Model", "Exp", "Accuracy", "Macro-P", "Macro-R", "Macro-F1", "Macro-F1 per seed (42 / 1 / 7)"], rows,
    [1750, 450, 1300, 1300, 1300, 1300, 1960]));
}
{
  const SP = D.seed_per_class, avg = (arr, i) => mean(arr.map((r) => r[i]));
  const keys = ["frozen_experiment_a", "last_layer_experiment_a", "frozen_experiment_b", "last_layer_experiment_b"];
  const rows = CAUSES.map((c, i) => {
    const r = [c, D.per_class.BERT_E1.support[i]];
    for (const [k, k2] of [[keys[0], keys[1]], [keys[2], keys[3]]]) {
      const f = avg(SP[k].F1, i), u = avg(SP[k2].F1, i);
      r.push(f3(avg(SP[k].P, i)), f3(avg(SP[k].R, i)), { t: f3(f), b: f > u, fill: "F2F2F2" });
      r.push(f3(avg(SP[k2].P, i)), f3(avg(SP[k2].R, i)), { t: f3(u), b: u >= f, fill: "F2F2F2" });
    }
    return r;
  });
  body.push(P("Table 7 breaks the three-seed averages down by cause. Averaged over the seeds, training the last layer raised F1 for **all eight causes in both experiments**. The largest gains are for corrosion (+0.145 in Experiment 1 and +0.177 in Experiment 2), material failure (+0.132 and +0.127) and other outside force damage (+0.124 and +0.103); the smallest are for other incident cause (+0.015) and natural force damage (+0.027) in Experiment 1. The fall in incorrect-operation F1 seen for seed 42 in Table 4, which compares against the original frozen run, does not hold on average: over the three seeds it rose from 0.345 to 0.379 in Experiment 1 and from 0.353 to 0.418 in Experiment 2. Recall on other incident cause also rose clearly in Experiment 1, from 0.262 to 0.405."));
  const seedAvg = (k) => { const [mode, ...e] = k.split("_experiment_"); const ex = "experiment_" + e.join("");
    const runs = [42, 1, 7].map((sd) => D.seeds[`${mode}_${ex}_${sd}`]);
    return { P: mean(runs.map((r) => r.P)), R: mean(runs.map((r) => r.R)), F1: mean(runs.map((r) => r.F1)), acc: mean(runs.map((r) => r.acc)) }; };
  rows.push(...avgRows(keys.map(seedAvg)));
  body.push(...table("Per-class test precision (P), recall (R) and F1 averaged over seeds 42, 1 and 7, for frozen BERT (Frz) and BERT with its last layer trained (Last), with macro and micro averages as in Table 4. Grey cells are F1; the higher per-class F1 of each pair is in bold.",
    ["Cause", "n", "Exp 1 Frz P", "R", "F1", "Exp 1 Last P", "R", "F1", "Exp 2 Frz P", "R", "F1", "Exp 2 Last P", "R", "F1"],
    rows, [1980, 420, 580, 580, 580, 580, 580, 580, 580, 580, 580, 580, 580, 580], { size: 15 }));
}
body.push(...figure("fig4_last_layer_seeds.png", "Mean test scores over three seeds for frozen BERT (grey) and BERT with its last layer trained (orange). Error bars show one standard deviation and dots the individual seeds. The y-axis starts at 0.40."));
body.push(H2("Where the Errors Go"));
body.push(P("Figure 4 shows row-normalised confusion matrices, in percentages of each true cause, for frozen BERT and the last-layer model in Experiment 1. For frozen BERT, the largest single error is corrosion predicted as material failure (20% of corrosion reports); incorrect operation is predicted as equipment failure 28% of the time, and other incident cause is scattered across six other classes, with only 29% correct. Training the last layer reduces the corrosion-to-material confusion to 7%, raising corrosion recall to 82%, and lifts other outside force damage from 45% to 61%. It also sends more incorrect-operation reports to equipment failure (36%) and moves 23% of other outside force damage into other incident cause."));
body.push(...figure("fig5_confusion.png", "Confusion matrices in % of each true cause (rows sum to 100%), Exp. 1, seed 42: frozen BERT (left), last layer trained (right).", 5.6));

// 5. Discussion
body.push(H1("Discussion"));
body.push(P("**Why BERT led, and why pooling mattered.** With only 2,130 real training narratives, the frozen BERT model learns just 6,152 parameters on top of contextual representations pretrained on general English [@devlin], whereas the recurrent models must learn their sequence encoders from scratch on top of static word vectors. The 0.248 macro-F1 gap between pooler output and mean pooling is consistent with the observation that the [CLS] vector of an un-fine-tuned BERT is a poor summary [@reimers]: the pooler was trained for next-sentence prediction, not for this task, whereas averaging lets every token contribute. The gaps between the top three original runs (0.553, 0.535 and 0.531) are small, however, and each comes from a single seed. Our own reruns show that single-run differences of this size are within noise: the frozen baseline in Section 4.3 scored between 0.508 and 0.535 macro-F1 in Experiment 1 depending on the seed, compared with 0.553 in the original run."));
body.push(P("**What training the last layer changes.** Upper BERT layers carry the most task-specific information [@jawahar], [@sun], so adapting layer 12 lets the representation reflect pipeline vocabulary (cathodic protection surveys, mainline valves, girth welds) rather than general English. The gains were largest where the frozen model confused related technical causes: corrosion versus material failure, and other outside force damage. The result agrees with Lee *et al.*, who found that most of the value of fine-tuning comes from the upper layers [@lee]. The cost is capacity: 7.1 million trainable parameters for 2,130 training narratives overfit quickly. In Experiment 2, training loss fell to 0.006 by epoch 20 while validation macro-F1 stayed between 0.61 and 0.64 from epoch 3 onward; in Experiment 1 the best validation score came at epoch 5. Early stopping and the small learning rate for layer 12 are therefore essential. Its smaller spread across seeds (0.009 versus 0.014 in Experiment 1) also makes it the more stable model."));
body.push(P("**Class weighting versus synthetic oversampling.** Oversampling raised the BiGRU's accuracy by 7.6 points but its macro-F1 by only 0.007, lowered the BiLSTM's macro-F1 by 0.067 and frozen BERT's by 0.022, and, averaged over seeds, left the last-layer model slightly below its class-weighted version (0.591 versus 0.599). When accuracy rises but macro-F1 does not, the extra correct predictions come mostly from the large classes. A likely reason is that the minority classes are minority classes partly because they are heterogeneous: *other incident cause* and *incorrect operation* cover many unrelated situations, and new narratives written from three examples tend to repeat typical phrasing instead of covering that variety. For the BiLSTM, oversampling cut other-incident-cause F1 from 0.245 to 0.042. Class weighting changes only the loss and leaves the real data distribution intact, which makes it the more reliable choice for this dataset."));
body.push(P("**Implications of the per-class results.** The per-class pattern largely reflects the label definitions. Corrosion and material failure overlap physically, because corrosion thins a wall that then cracks or ruptures, and operators describe both outcomes in similar terms. Incorrect operation narratives usually describe the equipment that was mishandled, which pulls predictions towards equipment failure. *Other incident cause* is a residual category defined by what it is not. In practice, a classifier at this level could pre-label reports with clear physical causes (excavation, corrosion, equipment, with F1 0.70–0.83 for the best model) and flag low-confidence or disagreeing predictions for an analyst, but it should not be trusted on the residual categories."));
body.push(P("**Limitations.** (i) The original comparison uses one seed per run, and the test set has only 25–31 narratives in the three smallest classes, so one prediction moves their recall by 3–4 points. (ii) The models were tuned separately and differ in input length (300 words versus 512 WordPiece tokens), optimiser and clipping, so their differences mix architecture with training choices. (iii) 6.4% of narratives are truncated for BERT. (iv) The gold labels are themselves assigned by operators and may be inconsistent, especially for the residual classes. (v) Only part of the synthetic data was reviewed by hand."));
body.push(P("**Recommendations.** Future work should unfreeze more upper layers with layer-wise learning-rate decay, or fine-tune the full model [@howard], [@sun]; continue BERT's pretraining on PHMSA narratives, which has helped on other specialised corpora [@gururangan]; handle long narratives with overlapping 512-token chunks or a long-document transformer [@beltagy]; evaluate every model over several seeds with one shared tuning budget; and combine fully reviewed synthetic narratives with, rather than instead of, class weighting. The application should be updated to serve the last-layer model, which outperformed the frozen head it currently uses. Finally, the sub-cause field could serve as an auxiliary training target, and an abstain option for low-confidence predictions would make the system safer to use."));

// 6. Conclusion
body.push(H1("Conclusion"));
body.push(P("We predicted pipeline incident causes from 3,044 operator narratives with a BiGRU, a BiLSTM with attention and frozen BERT, under class weighting and LLM-based oversampling. Frozen BERT with mean pooling was the strongest of the original models (macro-F1 0.553, accuracy 0.603), and pooling was the most consequential design choice. Training BERT's last encoder layer as well improved accuracy, macro precision, macro recall and macro-F1 in both experiments and on every seed, reaching 0.599 ± 0.009 macro-F1 and 0.655 accuracy with class weighting. Class weighting was at least as effective as synthetic oversampling. Clear physical causes such as excavation damage and corrosion are recognised well, while the residual categories, other incident cause and incorrect operation, remain difficult for every model."));

// References
body.push(H1("References"));
for (const [i, key] of order.entries()) {
  body.push(new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 40, line: 240 }, indent: { left: 480, hanging: 480 },
    children: [new TextRun({ text: `[${i + 1}]\t${REFS[key]}${REFS[key].includes("[Online]") ? " Accessed: Nov. 27, 2026." : ""}`, font: FONT, size: 18 })], tabStops: [{ type: "left", position: 480 }] }));
}
const unused = Object.keys(REFS).filter((k) => !order.includes(k));
if (unused.length) throw new Error("references never cited: " + unused.join(", "));

// ---------------------------------------------------------------- document
const doc = new Document({
  creator: "Team 1: Sakina Saifuddin, Muhammad Murtaza, Parva Shah",
  title: "Classifying Gas Transmission and Gathering Pipeline Incident Causes Using BiGRU, BiLSTM with Attention, and BERT-base",
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 28, bold: true }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true }, paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [{ reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18 })] })] }) },
    children: body,
  }],
});
const out = process.env.REPORT_OUT || path.join(ROOT, "reports", "Team1_Final_Report.docx");
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(out, b); console.log("wrote", out, "with", order.length, "references,", figN, "figures,", tabN, "tables"); });
