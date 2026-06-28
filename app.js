const defaultRows = [
  { ps: "A", x: "0", ns: "A", z: "0" },
  { ps: "A", x: "1", ns: "B", z: "0" },
  { ps: "B", x: "0", ns: "C", z: "1" },
  { ps: "B", x: "1", ns: "A", z: "0" },
  { ps: "C", x: "0", ns: "A", z: "1" },
  { ps: "C", x: "1", ns: "C", z: "1" }
];

const stateCode = {
  A: "00",
  B: "01",
  C: "10",
  D: "11"
};

let rows = structuredClone(defaultRows);

const els = {
  workspace: document.querySelector(".workspace"),
  stateTableBody: document.querySelector("#stateTable tbody"),
  inputHead: document.querySelector("#inputHead"),
  outputHead: document.querySelector("#outputHead"),
  inputVars: document.querySelector("#inputVars"),
  outputVars: document.querySelector("#outputVars"),
  outputMode: document.querySelector("#outputMode"),
  equationTableWrap: document.querySelector("#equationTableWrap"),
  kmapWrap: document.querySelector("#kmapWrap"),
  diagramWrap: document.querySelector("#diagramWrap"),
  clearTableBtn: document.querySelector("#clearTableBtn"),
  loadExampleBtn: document.querySelector("#loadExampleBtn"),
  generateBtn: document.querySelector("#generateBtn"),
  downloadSvgBtn: document.querySelector("#downloadSvgBtn"),
  exportReportBtn: document.querySelector("#exportReportBtn"),
  settingsBtn: document.querySelector("#settingsBtn"),
  aboutBtn: document.querySelector("#aboutBtn")
};

function selectedRadio(name) {
  return document.querySelector(`input[name="${name}"]:checked`).value;
}

function variableName(value, fallback) {
  const cleaned = String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, "")
    .slice(0, 8);
  return cleaned || fallback;
}

function inputName() {
  return variableName(els.inputVars.value, "X");
}

function outputName() {
  return variableName(els.outputVars.value, "Z");
}

function syncVariableHeadings() {
  els.inputHead.textContent = inputName();
  els.outputHead.textContent = outputName();
}

function normalizeState(value, fallback) {
  const letter = String(value || "").trim().toUpperCase().replace(/[^ABCD]/g, "").slice(0, 1);
  return letter || fallback;
}

function normalizeBit(value, fallback) {
  return String(value).trim() === "1" ? "1" : String(value).trim() === "0" ? "0" : fallback;
}

function codeOf(state) {
  return stateCode[state] || "00";
}

function bitOf(state, index) {
  return Number(codeOf(state)[index]);
}

function excitation(ffType, q, nextQ) {
  if (ffType === "t") return { t: q ^ nextQ };
  return {
    j: q === 0 && nextQ === 1 ? 1 : 0,
    k: q === 1 && nextQ === 0 ? 1 : 0
  };
}

function displayTerm(row) {
  const q1 = bitOf(row.ps, 0);
  const q0 = bitOf(row.ps, 1);
  const x = Number(row.x);
  const input = inputName();
  return [
    q1 ? "Q1" : "Q1'",
    q0 ? "Q0" : "Q0'",
    x ? input : `${input}'`
  ].join(" · ");
}

function compactTerm(term) {
  return term.replaceAll(" · ", "").replaceAll("'", "n");
}

function sop(label, activeRows) {
  const terms = activeRows.map(displayTerm);
  return {
    label,
    terms,
    equation: `${label} = ${terms.length ? terms.join(" + ") : "0"}`
  };
}

function effectiveOutputRows() {
  if (selectedRadio("modelType") === "mealy") {
    return rows.filter((row) => row.z === "1");
  }

  const stateOutput = new Map();
  rows.forEach((row) => {
    if (!stateOutput.has(row.ps)) stateOutput.set(row.ps, "0");
    if (row.z === "1") stateOutput.set(row.ps, "1");
  });
  return rows.filter((row) => stateOutput.get(row.ps) === "1");
}

function computeEquations() {
  const ffType = selectedRadio("ffType");
  const sets = {
    j1: [],
    k1: [],
    j0: [],
    k0: [],
    t1: [],
    t0: [],
    z: effectiveOutputRows()
  };

  rows.forEach((row) => {
    const q1 = bitOf(row.ps, 0);
    const q0 = bitOf(row.ps, 1);
    const nq1 = bitOf(row.ns, 0);
    const nq0 = bitOf(row.ns, 1);
    const e1 = excitation(ffType, q1, nq1);
    const e0 = excitation(ffType, q0, nq0);

    if (ffType === "t") {
      if (e1.t) sets.t1.push(row);
      if (e0.t) sets.t0.push(row);
    } else {
      if (e1.j) sets.j1.push(row);
      if (e1.k) sets.k1.push(row);
      if (e0.j) sets.j0.push(row);
      if (e0.k) sets.k0.push(row);
    }
  });

  const equations = ffType === "t"
    ? [sop("T1", sets.t1), sop("T0", sets.t0), sop(outputName(), sets.z)]
    : [sop("J1", sets.j1), sop("K1", sets.k1), sop("J0", sets.j0), sop("K0", sets.k0), sop(outputName(), sets.z)];

  return { ffType, equations };
}

function renderStateTable() {
  els.stateTableBody.innerHTML = "";
  rows.forEach((row, index) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input aria-label="Present State" value="${row.ps}" maxlength="1"></td>
      <td><input aria-label="Input X" value="${row.x}" maxlength="1"></td>
      <td><input aria-label="Next State" value="${row.ns}" maxlength="1"></td>
      <td><input aria-label="Output Z" value="${row.z}" maxlength="1"></td>
    `;
    const inputs = tr.querySelectorAll("input");
    inputs[0].addEventListener("input", () => {
      rows[index].ps = normalizeState(inputs[0].value, rows[index].ps);
      inputs[0].value = rows[index].ps;
      renderAll();
    });
    inputs[1].addEventListener("input", () => {
      rows[index].x = normalizeBit(inputs[1].value, rows[index].x);
      inputs[1].value = rows[index].x;
      renderAll();
    });
    inputs[2].addEventListener("input", () => {
      rows[index].ns = normalizeState(inputs[2].value, rows[index].ns);
      inputs[2].value = rows[index].ns;
      renderAll();
    });
    inputs[3].addEventListener("input", () => {
      rows[index].z = normalizeBit(inputs[3].value, rows[index].z);
      inputs[3].value = rows[index].z;
      renderAll();
    });
    els.stateTableBody.appendChild(tr);
  });
}

function renderEquationTable() {
  const { ffType, equations } = computeEquations();
  const ffRows = ffType === "t"
    ? [
      { ff: "FF for Q1", input: "T1", eq: equations[0].equation },
      { ff: "FF for Q0", input: "T0", eq: equations[1].equation }
    ]
    : [
      { ff: "FF for Q1", input: "J1", eq: equations[0].equation },
      { ff: "FF for Q1", input: "K1", eq: equations[1].equation },
      { ff: "FF for Q0", input: "J0", eq: equations[2].equation },
      { ff: "FF for Q0", input: "K0", eq: equations[3].equation }
    ];
  ffRows.push({ ff: "Output", input: equations[equations.length - 1].label, eq: equations[equations.length - 1].equation });

  els.equationTableWrap.innerHTML = `
    <table>
      <thead>
        <tr><th>Flip-Flop</th><th>Input</th><th>Equation</th></tr>
      </thead>
      <tbody>
        ${ffRows.map((row) => `
          <tr>
            <td>${row.ff}</td>
            <td>${row.input}</td>
            <td><strong>${row.eq}</strong></td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function renderKmap() {
  const { equations } = computeEquations();
  const first = equations[0];
  const onCells = new Set(first.terms.map(compactTerm));
  const cell = (q1, q0, x) => {
    const input = inputName();
    const term = `${q1 ? "Q1" : "Q1n"}${q0 ? "Q0" : "Q0n"}${x ? input : `${input}n`}`;
    return onCells.has(term) ? "1" : "0";
  };

  els.kmapWrap.innerHTML = `
    <p class="svg-small">${first.label}</p>
    <div class="kmap" aria-label="K-map example">
      <div class="axis"></div><div class="axis">Q0=0</div><div class="axis">Q0=1</div>
      <div class="axis">${inputName()}=0</div><div>${cell(0, 0, 0)}</div><div class="${cell(0, 1, 0) === "1" ? "grouped" : ""}">${cell(0, 1, 0)}</div>
      <div class="axis">${inputName()}=1</div><div>${cell(0, 0, 1)}</div><div class="${cell(0, 1, 1) === "1" ? "grouped" : ""}">${cell(0, 1, 1)}</div>
    </div>
    <p class="kmap-caption">(Simplified) ${first.equation}</p>
  `;
}

function svgText(x, y, content, cls = "svg-label") {
  return `<text class="${cls}" x="${x}" y="${y}">${content}</text>`;
}

function wire(points, cls = "wire") {
  return `<polyline class="${cls}" points="${points.map((point) => point.join(",")).join(" ")}"></polyline>`;
}

function dot(x, y) {
  return `<circle class="port-dot" cx="${x}" cy="${y}" r="3"></circle>`;
}

function notGate(x, y, label) {
  return `
    <g>
      <polygon class="component gate-fill" points="${x},${y - 13} ${x},${y + 13} ${x + 28},${y}"></polygon>
      <circle class="component" cx="${x + 35}" cy="${y}" r="5"></circle>
      ${svgText(x + 3, y + 32, label, "svg-small")}
    </g>
  `;
}

function andGate(x, y, label) {
  return `
    <g>
      <path class="component gate-fill" d="M ${x} ${y - 24} L ${x + 28} ${y - 24} Q ${x + 64} ${y} ${x + 28} ${y + 24} L ${x} ${y + 24} Z"></path>
      ${svgText(x + 14, y + 5, label, "svg-small")}
    </g>
  `;
}

function orGate(x, y, label, inputCount) {
  const h = Math.max(50, inputCount * 18 + 14);
  const top = y - h / 2;
  return `
    <g>
      <path class="component gate-fill" d="M ${x} ${top} C ${x + 20} ${top + 8}, ${x + 46} ${top + 14}, ${x + 74} ${y} C ${x + 46} ${top + h - 14}, ${x + 20} ${top + h - 8}, ${x} ${top + h} C ${x + 15} ${top + h - 18}, ${x + 15} ${top + 18}, ${x} ${top} Z"></path>
      ${svgText(x + 24, y + 5, label, "svg-small")}
    </g>
  `;
}

function jkFlipFlop(x, y, name) {
  return `
    <g>
      <rect class="component" x="${x}" y="${y}" width="112" height="150" rx="4"></rect>
      ${svgText(x + 42, y + 24, name)}
      ${svgText(x + 18, y + 50, "J", "svg-small")}
      ${svgText(x + 18, y + 106, "K", "svg-small")}
      ${svgText(x + 18, y + 132, "CLK", "svg-small")}
      ${svgText(x + 82, y + 64, "Q", "svg-small")}
      ${svgText(x + 78, y + 120, "Q'", "svg-small")}
      ${svgText(x + 30, y + 84, "JK", "svg-small")}
      ${svgText(x + 22, y + 98, "Flip-Flop", "svg-small")}
    </g>
  `;
}

function tFlipFlop(x, y, name) {
  return `
    <g>
      <rect class="component" x="${x}" y="${y}" width="112" height="150" rx="4"></rect>
      ${svgText(x + 42, y + 24, name)}
      ${svgText(x + 18, y + 78, "T", "svg-small")}
      ${svgText(x + 18, y + 132, "CLK", "svg-small")}
      ${svgText(x + 82, y + 64, "Q", "svg-small")}
      ${svgText(x + 78, y + 120, "Q'", "svg-small")}
      ${svgText(x + 34, y + 98, "T", "svg-small")}
      ${svgText(x + 22, y + 112, "Flip-Flop", "svg-small")}
    </g>
  `;
}

function outputTerminal(x, y, label) {
  return `
    <g>
      <line class="component port-stub" x1="${x - 16}" y1="${y}" x2="${x}" y2="${y}"></line>
      <rect class="component" x="${x}" y="${y - 18}" width="58" height="36" rx="18"></rect>
      ${svgText(x + 20, y + 5, label)}
    </g>
  `;
}

function varsForTerm(term) {
  if (!term || term === "0") return ["0"];
  const vars = [];
  const input = inputName();
  if (term.includes("Q1'")) vars.push("Q1n");
  else if (term.includes("Q1")) vars.push("Q1");
  if (term.includes("Q0'")) vars.push("Q0n");
  else if (term.includes("Q0")) vars.push("Q0");
  if (term.includes(`${input}'`)) vars.push("Xn");
  else if (term.includes(input)) vars.push("X");
  return vars;
}

function equationTerms(eq) {
  return eq.terms.length ? eq.terms : ["0"];
}

function logicGroupHeight(eq) {
  return Math.max(112, equationTerms(eq).length * 46 + 54);
}

function renderLogicGroup(group, sources, wires, components, labels) {
  const terms = equationTerms(group.eq);
  const andX = 326;
  const orX = 458;
  const routeX = group.routeX || group.portX - 26;
  const termYs = terms.map((_, index) => group.top + 44 + index * 46);
  const orY = termYs.reduce((sum, y) => sum + y, 0) / termYs.length;

  labels.push(svgText(306, group.top + 20, group.eq.equation, "svg-small"));

  terms.forEach((term, termIndex) => {
    const y = termYs[termIndex];
    const variables = varsForTerm(term);
    components.push(andGate(andX, y, term === "0" ? "0" : `${group.eq.label}.${termIndex + 1}`));

    if (term === "0") {
      labels.push(svgText(andX - 42, y + 4, "logic 0", "svg-small"));
      wires.push(wire([[andX - 18, y], [andX, y]]));
    } else {
      variables.forEach((name, varIndex) => {
        const inputY = y - 12 + varIndex * 12;
        const laneX = sources[name].x;
        wires.push(wire([[laneX, inputY], [andX - 16, inputY], [andX, inputY]]));
        wires.push(dot(andX, inputY));
      });
    }

    const orInY = orY - ((terms.length - 1) * 12) + termIndex * 24;
    wires.push(wire([[andX + 64, y], [orX - 24, y], [orX - 24, orInY], [orX, orInY]]));
    wires.push(dot(orX, orInY));
  });

  components.push(orGate(orX, orY, group.eq.label, terms.length));
  wires.push(wire([[orX + 74, orY], [routeX, orY], [routeX, group.portY], [group.portX, group.portY]]));
  wires.push(dot(group.portX, group.portY));
}

function buildDiagramGroups(ffType, equations) {
  const defs = ffType === "t"
    ? [
      { eq: equations[0], target: "q1", pin: "t" },
      { eq: equations[1], target: "q0", pin: "t" },
      { eq: equations[2], target: "z", pin: "out" }
    ]
    : [
      { eq: equations[0], target: "q1", pin: "j" },
      { eq: equations[1], target: "q1", pin: "k" },
      { eq: equations[2], target: "q0", pin: "j" },
      { eq: equations[3], target: "q0", pin: "k" },
      { eq: equations[4], target: "z", pin: "out" }
    ];

  let cursor = 96;
  return defs.map((def) => {
    const height = logicGroupHeight(def.eq);
    const group = { ...def, top: cursor, height, center: cursor + height / 2 };
    cursor += height + 26;
    return group;
  });
}

function averageCenter(groups, target) {
  const picked = groups.filter((group) => group.target === target);
  return picked.reduce((sum, group) => sum + group.center, 0) / picked.length;
}

function renderDiagram() {
  const { ffType, equations } = computeEquations();
  const groups = buildDiagramGroups(ffType, equations);
  const diagramHeight = Math.max(620, groups[groups.length - 1].top + groups[groups.length - 1].height + 92);
  const wires = [];
  const components = [];
  const labels = [];
  const sources = {
    X: { x: 74, y: 62 },
    Xn: { x: 122, y: 92 },
    Q1: { x: 172, y: 44 },
    Q0: { x: 214, y: 44 },
    Q1n: { x: 256, y: 44 },
    Q0n: { x: 298, y: 44 }
  };

  const ff1 = { x: 650, y: Math.max(74, averageCenter(groups, "q1") - 75) };
  const ff0 = { x: 650, y: Math.max(ff1.y + 190, averageCenter(groups, "q0") - 75) };
  const zGroup = groups.find((group) => group.target === "z");
  const outputPort = { x: 702, y: zGroup.center };

  groups.forEach((group) => {
    if (group.target === "q1") {
      group.portX = ff1.x;
      group.portY = ffType === "t" ? ff1.y + 78 : group.pin === "j" ? ff1.y + 50 : ff1.y + 106;
      group.routeX = ff1.x - 30;
    } else if (group.target === "q0") {
      group.portX = ff0.x;
      group.portY = ffType === "t" ? ff0.y + 78 : group.pin === "j" ? ff0.y + 50 : ff0.y + 106;
      group.routeX = ff0.x - 30;
    } else {
      group.portX = outputPort.x;
      group.portY = outputPort.y;
      group.routeX = outputPort.x - 30;
    }
  });

  labels.push(svgText(22, 66, inputName()));
  labels.push(svgText(22, 96, `${inputName()}'`));
  labels.push(svgText(150, 28, "Q1", "svg-small"));
  labels.push(svgText(196, 28, "Q0", "svg-small"));
  labels.push(svgText(236, 28, "Q1'", "svg-small"));
  labels.push(svgText(278, 28, "Q0'", "svg-small"));
  labels.push(svgText(22, diagramHeight - 36, "CLK"));

  wires.push(wire([[42, 62], [sources.X.x, 62], [sources.X.x, diagramHeight - 70]]));
  wires.push(wire([[42, 92], [72, 92]]));
  components.push(notGate(72, 92, `${inputName()}'`));
  wires.push(wire([[112, 92], [sources.Xn.x, 92], [sources.Xn.x, diagramHeight - 70]]));

  ["Q1", "Q0", "Q1n", "Q0n"].forEach((name) => {
    wires.push(wire([[sources[name].x, 44], [sources[name].x, diagramHeight - 70]], "wire feedback"));
  });

  const clkY = diagramHeight - 40;
  wires.push(wire([[42, clkY], [ff1.x - 48, clkY], [ff1.x - 48, ff1.y + 132], [ff1.x, ff1.y + 132]], "wire clock"));
  wires.push(wire([[42, clkY], [ff0.x - 64, clkY], [ff0.x - 64, ff0.y + 132], [ff0.x, ff0.y + 132]], "wire clock"));
  wires.push(dot(ff1.x, ff1.y + 132));
  wires.push(dot(ff0.x, ff0.y + 132));

  if (ffType === "t") {
    components.push(tFlipFlop(ff1.x, ff1.y, "Q1"));
    components.push(tFlipFlop(ff0.x, ff0.y, "Q0"));
  } else {
    components.push(jkFlipFlop(ff1.x, ff1.y, "Q1"));
    components.push(jkFlipFlop(ff0.x, ff0.y, "Q0"));
  }

  const feedbackRight = 825;
  const q1Top = 44;
  const q0Top = 56;
  const q1nTop = 68;
  const q0nTop = 80;
  wires.push(wire([[ff1.x + 112, ff1.y + 64], [feedbackRight, ff1.y + 64], [feedbackRight, q1Top], [sources.Q1.x, q1Top]], "wire feedback"));
  wires.push(wire([[ff0.x + 112, ff0.y + 64], [feedbackRight + 22, ff0.y + 64], [feedbackRight + 22, q0Top], [sources.Q0.x, q0Top]], "wire feedback"));
  wires.push(wire([[ff1.x + 112, ff1.y + 120], [feedbackRight + 44, ff1.y + 120], [feedbackRight + 44, q1nTop], [sources.Q1n.x, q1nTop]], "wire feedback"));
  wires.push(wire([[ff0.x + 112, ff0.y + 120], [feedbackRight + 66, ff0.y + 120], [feedbackRight + 66, q0nTop], [sources.Q0n.x, q0nTop]], "wire feedback"));

  labels.push(svgText(feedbackRight + 4, ff1.y + 68, "Q1", "svg-small"));
  labels.push(svgText(feedbackRight + 26, ff0.y + 68, "Q0", "svg-small"));
  labels.push(svgText(feedbackRight + 48, ff1.y + 124, "Q1'", "svg-small"));
  labels.push(svgText(feedbackRight + 70, ff0.y + 124, "Q0'", "svg-small"));

  groups.forEach((group) => renderLogicGroup(group, sources, wires, components, labels));
  components.push(outputTerminal(outputPort.x + 58, outputPort.y, outputName()));
  wires.push(wire([[outputPort.x, outputPort.y], [outputPort.x + 42, outputPort.y]]));

  const svg = `
    <svg class="logic-svg" viewBox="0 0 930 ${diagramHeight}" width="100%" height="${diagramHeight}" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="930" height="${diagramHeight}" fill="#fff"></rect>
      <g id="wire-layer">${wires.join("")}</g>
      <g id="component-layer">${components.join("")}</g>
      <g id="dot-layer">${Object.values(sources).map((source) => dot(source.x, source.y)).join("")}</g>
      <g id="label-layer">${labels.join("")}</g>
    </svg>
  `;
  els.diagramWrap.innerHTML = svg;
}

function applyOutputMode() {
  els.workspace.classList.remove("only-output1", "only-output2");
  if (els.outputMode.value === "output1") els.workspace.classList.add("only-output1");
  if (els.outputMode.value === "output2") els.workspace.classList.add("only-output2");
}

function renderAll() {
  syncVariableHeadings();
  renderEquationTable();
  renderKmap();
  renderDiagram();
  applyOutputMode();
}

function download(filename, value, type) {
  const blob = new Blob([value], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function downloadSvg() {
  renderDiagram();
  download("output2-sequential-circuit-diagram.svg", els.diagramWrap.querySelector("svg").outerHTML, "image/svg+xml");
}

function exportReport() {
  const { equations } = computeEquations();
  const tableRows = rows.map((row) => `<tr><td>${row.ps}</td><td>${row.x}</td><td>${row.ns}</td><td>${row.z}</td></tr>`).join("");
  const equationItems = equations.map((eq) => `<li>${eq.equation}</li>`).join("");
  const svg = els.diagramWrap.querySelector("svg").outerHTML;
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Sequential Circuit Design Report</title>
  <style>
    body{font-family:Arial,Helvetica,sans-serif;margin:28px;color:#1e2735}
    table{border-collapse:collapse;width:100%;margin:16px 0}
    th,td{border:1px solid #d7dde7;padding:8px;text-align:center}
    th{background:#edf1f7}
    svg{max-width:100%;border:1px solid #d7dde7}
  </style>
</head>
<body>
  <h1>Sequential Circuit Design Report</h1>
  <p>Model: ${selectedRadio("modelType").toUpperCase()}</p>
  <p>Flip-Flop: ${selectedRadio("ffType").toUpperCase()}</p>
  <h2>State Table</h2>
  <table><thead><tr><th>Present State</th><th>${inputName()}</th><th>Next State</th><th>${outputName()}</th></tr></thead><tbody>${tableRows}</tbody></table>
  <h2>OUTPUT 1: Equations</h2>
  <ul>${equationItems}</ul>
  <h2>OUTPUT 2: Logic Gate Diagram</h2>
  ${svg}
</body>
</html>`;
  download("sequential-circuit-report.html", html, "text/html");
}

document.querySelectorAll('input[name="modelType"], input[name="ffType"]').forEach((input) => {
  input.addEventListener("change", renderAll);
});

els.inputVars.addEventListener("input", renderAll);
els.outputVars.addEventListener("input", renderAll);
els.outputMode.addEventListener("change", applyOutputMode);
els.clearTableBtn.addEventListener("click", () => {
  rows = rows.map(() => ({ ps: "A", x: "0", ns: "A", z: "0" }));
  renderStateTable();
  renderAll();
});
els.loadExampleBtn.addEventListener("click", () => {
  rows = structuredClone(defaultRows);
  renderStateTable();
  renderAll();
});
els.generateBtn.addEventListener("click", renderAll);
els.downloadSvgBtn.addEventListener("click", downloadSvg);
els.exportReportBtn.addEventListener("click", exportReport);
els.settingsBtn.addEventListener("click", () => alert("Use the red option boxes to change model and flip-flop type."));
els.aboutBtn.addEventListener("click", () => alert("Sequential Circuit Design Automation System: generates Output 1 equations and Output 2 logic-gate diagrams."));

renderStateTable();
renderAll();
