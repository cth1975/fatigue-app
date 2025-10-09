const DEFAULT_FORM = {
  ultimate_tensile_strength: "900000000",
  reduction_of_area: "0.45",
  elastic_modulus: "210000000000",
  strain_amplitude: "0.005",
  mean_stress: "100000000",
};

const DEFAULT_API_BASE = window.location.origin.includes("localhost")
  ? "http://localhost:8000"
  : "";
const API_BASE_URL = document.body.dataset.apiBase || DEFAULT_API_BASE;

const DEFAULT_B = -0.09;
const DEFAULT_C = -0.56;
const DEFAULT_SIGMA_MULTIPLIER = 1.5;
const DEFAULT_EPSILON_FACTOR = 0.59;
const MIN_LOG_CYCLES = -6;
const MAX_LOG_CYCLES = 12;
const SCAN_STEP = 0.5;
const ROOT_TOL = 1e-6;
const MAX_ITER = 200;
const CHART_WIDTH = 760;
const CHART_HEIGHT = 360;
const CHART_MARGIN = { top: 20, right: 24, bottom: 48, left: 72 };
const CHART_INNER_WIDTH = CHART_WIDTH - CHART_MARGIN.left - CHART_MARGIN.right;
const CHART_INNER_HEIGHT = CHART_HEIGHT - CHART_MARGIN.top - CHART_MARGIN.bottom;

const SCIENTIFIC_FORMATTER = new Intl.NumberFormat(undefined, {
  notation: "scientific",
  maximumFractionDigits: 3,
});

const FLOAT_FORMATTER = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 6,
});

const SERIES = [
  { key: "totalStrain", label: "Total strain", color: "#2563eb" },
  { key: "elasticStrain", label: "Elastic", color: "#16a34a", dasharray: "6 6" },
  { key: "plasticStrain", label: "Plastic", color: "#dc2626", dasharray: "2 6" },
];

const LOG10 = (value) => Math.log10(value);

const generateTicks = (min, max, count) => {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return [];
  }
  if (max === min) {
    return [min];
  }
  const step = (max - min) / count;
  return Array.from({ length: count + 1 }, (_, index) => min + step * index);
};

const deriveUniversalSlopes = (request) => {
  const su = request.ultimate_tensile_strength;
  const reduction = Number(request.reduction_of_area);

  const sigma_f_prime = DEFAULT_SIGMA_MULTIPLIER * su;
  const fractureDuctility = Math.log(1 / (1 - reduction));
  const epsilon_f_prime = DEFAULT_EPSILON_FACTOR * fractureDuctility;

  return {
    sigma_f_prime,
    epsilon_f_prime,
    b: DEFAULT_B,
    c: DEFAULT_C,
  };
};

const scanBracket = (func) => {
  let x = MIN_LOG_CYCLES;
  let fPrev = func(x);
  if (fPrev === 0) {
    return [x, x];
  }
  while (x <= MAX_LOG_CYCLES) {
    const xNext = x + SCAN_STEP;
    const fNext = func(xNext);
    if (fPrev === 0) {
      return [x, x];
    }
    if (fPrev * fNext <= 0) {
      return [x, xNext];
    }
    x = xNext;
    fPrev = fNext;
  }
  throw new Error("Failed to bracket root within search envelope.");
};

const bisect = (func, lower, upper) => {
  let fLower = func(lower);
  let fUpper = func(upper);
  if (fLower === 0) {
    return lower;
  }
  if (fUpper === 0) {
    return upper;
  }
  if (fLower * fUpper > 0) {
    throw new Error("Bisection requires a sign change across the bracket.");
  }
  let low = lower;
  let high = upper;
  for (let iteration = 0; iteration < MAX_ITER; iteration += 1) {
    const mid = 0.5 * (low + high);
    const fMid = func(mid);
    if (Math.abs(fMid) < ROOT_TOL || Math.abs(high - low) < ROOT_TOL) {
      return mid;
    }
    if (fLower * fMid < 0) {
      high = mid;
      fUpper = fMid;
    } else {
      low = mid;
      fLower = fMid;
    }
  }
  return 0.5 * (low + high);
};

const solveCycles = (request, params) => {
  const { strain_amplitude: epsilonA, mean_stress: sigmaM, elastic_modulus: elasticModulus } = request;
  const effectiveSigma = params.sigma_f_prime - sigmaM;
  if (effectiveSigma <= 0) {
    return null;
  }

  const equation = (logCycles) => {
    const elasticTerm = (effectiveSigma / elasticModulus) * Math.pow(10, params.b * logCycles);
    const plasticTerm = params.epsilon_f_prime * Math.pow(10, params.c * logCycles);
    return elasticTerm + plasticTerm - epsilonA;
  };

  try {
    const [lower, upper] = scanBracket(equation);
    const root = bisect(equation, lower, upper);
    const twoNf = Math.pow(10, root);
    return twoNf / 2;
  } catch (error) {
    console.warn("Local solver failed to converge", error);
    return null;
  }
};

const solveLocally = (request) => {
  const params = deriveUniversalSlopes(request);
  const cycles = solveCycles(request, params);
  return {
    cycles_to_failure: cycles,
    sigma_f_prime: params.sigma_f_prime,
    epsilon_f_prime: params.epsilon_f_prime,
    b: params.b,
    c: params.c,
    note: cycles
      ? "Solved locally with log-space bisection on 2*Nf."
      : "Local solver could not converge with supplied inputs.",
  };
};

const buildChartModel = (result, request) => {
  if (!result || !request) {
    return null;
  }
  const { sigma_f_prime, epsilon_f_prime, b, c } = result;
  const effectiveSigma = sigma_f_prime - request.mean_stress;
  if (effectiveSigma <= 0) {
    return null;
  }

  const highlightLogCycles =
    result.cycles_to_failure && result.cycles_to_failure > 0
      ? LOG10(result.cycles_to_failure)
      : null;

  const minLogCycles = highlightLogCycles ? Math.min(highlightLogCycles - 2, -1) : -1;
  const maxLogCycles = highlightLogCycles ? Math.max(highlightLogCycles + 2, 6) : 6;
  const steps = 80;
  const points = [];

  for (let index = 0; index <= steps; index += 1) {
    const logCycles = minLogCycles + ((maxLogCycles - minLogCycles) * index) / steps;
    const cycles = Math.pow(10, logCycles);
    const twoN = cycles * 2;
    const elasticStrain = (effectiveSigma / request.elastic_modulus) * Math.pow(twoN, b);
    const plasticStrain = epsilon_f_prime * Math.pow(twoN, c);
    points.push({
      logCycles,
      cycles,
      elasticStrain,
      plasticStrain,
      totalStrain: elasticStrain + plasticStrain,
    });
  }

  const highlight = highlightLogCycles
    ? (() => {
        if (!result.cycles_to_failure) {
          return null;
        }
        const twoN = result.cycles_to_failure * 2;
        const elasticStrain = (effectiveSigma / request.elastic_modulus) * Math.pow(twoN, b);
        const plasticStrain = epsilon_f_prime * Math.pow(twoN, c);
        return {
          logCycles: highlightLogCycles,
          totalStrain: elasticStrain + plasticStrain,
        };
      })()
    : null;

  const strainValues = points.flatMap((point) => [
    point.totalStrain,
    point.elasticStrain,
    point.plasticStrain,
  ]);

  if (highlight) {
    strainValues.push(highlight.totalStrain);
  }

  const xMin = Math.min(...points.map((point) => point.logCycles));
  const xMax = Math.max(...points.map((point) => point.logCycles));
  const yMin = 0;
  const yMax = Math.max(...strainValues);

  if (!Number.isFinite(yMax) || yMax <= 0) {
    return null;
  }

  const xScale = (value) =>
    CHART_MARGIN.left + ((value - xMin) / (xMax - xMin || 1)) * CHART_INNER_WIDTH;
  const yScale = (value) =>
    CHART_HEIGHT - CHART_MARGIN.bottom - ((value - yMin) / (yMax - yMin || 1)) * CHART_INNER_HEIGHT;

  return {
    points,
    xScale,
    yScale,
    xTicks: generateTicks(xMin, xMax, 5),
    yTicks: generateTicks(yMin, yMax, 5),
    highlight,
  };
};

const updateLegend = (legendEl) => {
  legendEl.innerHTML = SERIES.map((series) => {
    const swatchStyle = series.dasharray
      ? `background-image: repeating-linear-gradient(90deg, ${series.color}, ${series.color} 6px, transparent 6px, transparent 12px); background-color: transparent; border-color: ${series.color};`
      : `background-color: ${series.color};`;
    return `
      <span class="legend-item">
        <span class="legend-swatch" style="${swatchStyle}"></span>
        ${series.label}
      </span>
    `;
  }).join("");
};

const renderChart = (svgEl, placeholderEl, legendEl, chartModel) => {
  if (!chartModel) {
    svgEl.innerHTML = "";
    svgEl.setAttribute("aria-hidden", "true");
    placeholderEl.hidden = false;
    legendEl.innerHTML = "";
    return;
  }

  placeholderEl.hidden = true;
  svgEl.removeAttribute("aria-hidden");

  const axisLines = `
    <line x1="${CHART_MARGIN.left}" y1="${CHART_HEIGHT - CHART_MARGIN.bottom}" x2="${
    CHART_WIDTH - CHART_MARGIN.right
  }" y2="${CHART_HEIGHT - CHART_MARGIN.bottom}" class="axis"></line>
    <line x1="${CHART_MARGIN.left}" y1="${CHART_MARGIN.top}" x2="${CHART_MARGIN.left}" y2="${
    CHART_HEIGHT - CHART_MARGIN.bottom
  }" class="axis"></line>
  `;

  const xTicks = chartModel.xTicks
    .map((tick) => {
      const x = chartModel.xScale(tick);
      return `
        <g transform="translate(${x}, 0)">
          <line y1="${CHART_HEIGHT - CHART_MARGIN.bottom}" y2="${
        CHART_HEIGHT - CHART_MARGIN.bottom + 6
      }" class="tick"></line>
          <text y="${CHART_HEIGHT - CHART_MARGIN.bottom + 24}" text-anchor="middle" class="tick-label">
            10^${tick.toFixed(1)}
          </text>
        </g>
      `;
    })
    .join("");

  const yTicks = chartModel.yTicks
    .map((tick) => {
      const y = chartModel.yScale(tick);
      return `
        <g transform="translate(0, ${y})">
          <line x1="${CHART_MARGIN.left - 6}" x2="${CHART_MARGIN.left}" class="tick"></line>
          <text x="${CHART_MARGIN.left - 10}" text-anchor="end" alignment-baseline="middle" class="tick-label">
            ${tick.toExponential(2)}
          </text>
          <line x1="${CHART_MARGIN.left}" x2="${CHART_WIDTH - CHART_MARGIN.right}" class="grid"></line>
        </g>
      `;
    })
    .join("");

  const axisLabels = `
    <text x="${(CHART_MARGIN.left + CHART_WIDTH - CHART_MARGIN.right) / 2}" y="${
    CHART_HEIGHT - 8
  }" text-anchor="middle" class="axis-label">Cycles (log₁₀)</text>
    <text x="16" y="${(CHART_HEIGHT - CHART_MARGIN.bottom + CHART_MARGIN.top) / 2}" text-anchor="middle" transform="rotate(-90 16 ${(CHART_HEIGHT - CHART_MARGIN.bottom + CHART_MARGIN.top) / 2})" class="axis-label">Strain amplitude</text>
  `;

  const seriesPaths = SERIES.map((series) => {
    const path = chartModel.points
      .map((point, index) => {
        const command = index === 0 ? "M" : "L";
        return `${command}${chartModel.xScale(point.logCycles)} ${chartModel.yScale(point[series.key])}`;
      })
      .join(" ");
    return `<path d="${path}" fill="none" stroke="${series.color}" stroke-width="2"${
      series.dasharray ? ` stroke-dasharray="${series.dasharray}"` : ""
    }></path>`;
  }).join("");

  const highlightMarkup = chartModel.highlight
    ? `
      <g>
        <circle cx="${chartModel.xScale(chartModel.highlight.logCycles)}" cy="${chartModel.yScale(
        chartModel.highlight.totalStrain
      )}" r="6" fill="#f59e0b" stroke="#b45309" stroke-width="2"></circle>
        <text x="${chartModel.xScale(chartModel.highlight.logCycles)}" y="${chartModel.yScale(
        chartModel.highlight.totalStrain
      ) - 12}" text-anchor="middle" class="highlight-label">Predicted Nf</text>
      </g>
    `
    : "";

  svgEl.innerHTML = `
    <title>Strain-life response over cycles</title>
    ${axisLines}
    ${xTicks}
    ${yTicks}
    ${axisLabels}
    ${seriesPaths}
    ${highlightMarkup}
  `;

  updateLegend(legendEl);
};

const renderResults = (resultsEl, result) => {
  if (!result) {
    resultsEl.hidden = true;
    resultsEl.innerHTML = "";
    return;
  }

  resultsEl.hidden = false;
  resultsEl.innerHTML = `
    <div>
      <h2>Cycles to failure</h2>
      <p class="result-value">${
        result.cycles_to_failure
          ? SCIENTIFIC_FORMATTER.format(result.cycles_to_failure)
          : "Solver did not converge"
      }</p>
    </div>
    <div>
      <h3>Derived coefficients</h3>
      <ul>
        <li>σ<sub>f</sub>' = ${FLOAT_FORMATTER.format(result.sigma_f_prime)} Pa</li>
        <li>ε<sub>f</sub>' = ${FLOAT_FORMATTER.format(result.epsilon_f_prime)}</li>
        <li>b = ${FLOAT_FORMATTER.format(result.b)}</li>
        <li>c = ${FLOAT_FORMATTER.format(result.c)}</li>
      </ul>
    </div>
    <p class="note">${result.note}</p>
  `;
};

const buildLayout = (root) => {
  root.innerHTML = `
    <main class="app-shell">
      <section class="panel" id="form-panel">
        <h1>Fatigue Calculator</h1>
        <p>
          Enter material and load case data to estimate cycles-to-failure using the Morrow strain&ndash;life approach.
          The chart visualises the strain life curve derived from the Universal Slopes coefficients.
        </p>
        <form class="input-form">
          <div class="form-grid">
            <label>
              Ultimate tensile strength (Pa)
              <input type="number" inputmode="decimal" min="0" step="any" name="ultimate_tensile_strength" required />
            </label>
            <label>
              Reduction of area (0-1)
              <input type="number" inputmode="decimal" min="0" max="1" step="any" name="reduction_of_area" required />
            </label>
            <label>
              Elastic modulus (Pa)
              <input type="number" inputmode="decimal" min="0" step="any" name="elastic_modulus" required />
            </label>
            <label>
              Strain amplitude (ε)
              <input type="number" inputmode="decimal" min="0" step="any" name="strain_amplitude" required />
            </label>
            <label>
              Mean stress (Pa)
              <input type="number" inputmode="decimal" step="any" name="mean_stress" />
            </label>
          </div>
          <button type="submit">Estimate fatigue life</button>
        </form>
        <p class="error" id="error-message" hidden></p>
        <div class="results-grid" id="results" hidden></div>
      </section>
      <section class="panel chart-panel">
        <h2>Strain&ndash;life curve</h2>
        <svg class="chart-svg" viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}" role="img" aria-hidden="true"></svg>
        <div class="legend"></div>
        <p class="placeholder" id="chart-placeholder">Submit a valid load case to render the strain&ndash;life curve.</p>
      </section>
    </main>
  `;

  const form = root.querySelector("form");
  const inputs = form.querySelectorAll("input");
  inputs.forEach((input) => {
    const key = input.name;
    if (key in DEFAULT_FORM) {
      input.value = DEFAULT_FORM[key];
    }
  });

  return {
    form,
    submitButton: form.querySelector("button[type=submit]"),
    errorEl: root.querySelector("#error-message"),
    resultsEl: root.querySelector("#results"),
    svgEl: root.querySelector(".chart-svg"),
    legendEl: root.querySelector(".legend"),
    placeholderEl: root.querySelector("#chart-placeholder"),
  };
};

export function initApp(root) {
  const {
    form,
    submitButton,
    errorEl,
    resultsEl,
    svgEl,
    legendEl,
    placeholderEl,
  } = buildLayout(root);

  let lastRequest = null;
  let lastResult = null;

  const updateUI = () => {
    renderResults(resultsEl, lastResult);
    const chartModel = buildChartModel(lastResult, lastRequest);
    renderChart(svgEl, placeholderEl, legendEl, chartModel);
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = new FormData(form);
    const prepared = Object.fromEntries(formData.entries());

    const numericRequest = {
      ultimate_tensile_strength: Number(prepared.ultimate_tensile_strength),
      reduction_of_area: Number(prepared.reduction_of_area),
      elastic_modulus: Number(prepared.elastic_modulus),
      strain_amplitude: Number(prepared.strain_amplitude),
      mean_stress: Number(prepared.mean_stress || 0),
    };

    if (Object.values(numericRequest).some((value) => Number.isNaN(value) || !Number.isFinite(value))) {
      errorEl.textContent = "Please supply numeric values for all input fields.";
      errorEl.hidden = false;
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Estimating...";
    errorEl.hidden = true;

    let remotePayload = null;
    let remoteErrorMessage = null;

    if (API_BASE_URL) {
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/fatigue`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...numericRequest, overrides: {} }),
        });
        if (!response.ok) {
          const message = await response.text();
          throw new Error(message || `Request failed (${response.status}).`);
        }
        remotePayload = await response.json();
      } catch (error) {
        remoteErrorMessage = error instanceof Error ? error.message : "Unexpected error contacting fatigue API.";
        console.warn("Remote fatigue solver unavailable:", remoteErrorMessage);
      }
    }

    const localSolution = solveLocally(numericRequest);
    lastResult = remotePayload
      ? remotePayload
      : {
          ...localSolution,
          note: remoteErrorMessage
            ? `${localSolution.note} Remote solver error: ${remoteErrorMessage}`
            : localSolution.note,
        };
    lastRequest = numericRequest;

    if (remotePayload || !remoteErrorMessage) {
      errorEl.hidden = true;
    } else {
      errorEl.textContent = `Remote solver unavailable. Showing local estimate instead. (${remoteErrorMessage})`;
      errorEl.hidden = false;
    }

    submitButton.disabled = false;
    submitButton.textContent = "Estimate fatigue life";
    updateUI();
  });

  updateUI();
}
