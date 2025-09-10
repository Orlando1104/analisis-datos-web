/**
 * Función principal que se ejecuta al cargar la página y al presionar el botón.
 */
function runAnalysis() {
    const factor = parseFloat(document.getElementById('multiplicationFactor').value) || 0;

    // 1. Generar Coeficientes Aleatorios (replicando =(RAND()-RAND())*$A$2)
    const coefficients = generateCoefficients(factor);

    // 2. Calcular los datos principales (Y1 a Y7 y la sumatoria)
    const mainData = calculateMainData(coefficients);

    // 3. Normalizar los datos de X y Y Sumatoria
    const normalizedData = normalizeData(mainData);

    // 4. Agrupar datos en rangos (binning)
    const binnedData01 = binData(normalizedData, 0.1);
    const binnedData005 = binData(normalizedData, 0.05);

    // 5. Mostrar todos los resultados (tablas y gráficos) en la página web
    displayResults(coefficients, normalizedData, binnedData01, binnedData005);
}

/**
 * Genera una matriz de 3x7 de coeficientes aleatorios.
 * Cada coeficiente es (aleatorio1 - aleatorio2) * factor.
 * @param {number} factor - El factor de multiplicación.
 * @returns {number[][]} Una matriz de 3x7.
 */
function generateCoefficients(factor) {
    const coeffs = [];
    for (let i = 0; i < 3; i++) {
        const row = [];
        for (let j = 0; j < 7; j++) {
            row.push((Math.random() - Math.random()) * factor);
        }
        coeffs.push(row);
    }
    return coeffs;
}

/**
 * Calcula los valores de Y1 a Y7 y su sumatoria para X de 0 a 360.
 * Replica la fórmula: C1 * SIN(RADIANS(C2 * X + C3))
 * @param {number[][]} coeffs - La matriz de coeficientes.
 * @returns {object[]} Un array de objetos con los datos calculados.
 */
function calculateMainData(coeffs) {
    const data = [];
    for (let x = 0; x <= 360; x++) {
        const row = { x };
        let ySumatoria = 0;
        for (let i = 0; i < 7; i++) {
            const c1 = coeffs[0][i]; // Coeficiente de la fila 5 de Excel
            const c2 = coeffs[1][i]; // Coeficiente de la fila 6 de Excel
            const c3 = coeffs[2][i]; // Coeficiente de la fila 7 de Excel
            const angleInRadians = ((c2 * x) + c3) * (Math.PI / 180);
            const yValue = c1 * Math.sin(angleInRadians);
            row[`y${i + 1}`] = yValue;
            ySumatoria += yValue;
        }
        row.ySumatoria = ySumatoria;
        data.push(row);
    }
    return data;
}

/**
 * Normaliza los valores de X y Y Sumatoria entre 0 y 1.
 * @param {object[]} mainData - Los datos calculados.
 * @returns {object[]} Un array de objetos con xNormalized y yNormalized.
 */
function normalizeData(mainData) {
    const xValues = mainData.map(d => d.x);
    const ySumValues = mainData.map(d => d.ySumatoria);

    const minX = Math.min(...xValues);
    const maxX = Math.max(...xValues);
    const minY = Math.min(...ySumValues);
    const maxY = Math.max(...ySumValues);

    return mainData.map(d => ({
        xNormalized: (d.x - minX) / (maxX - minX),
        yNormalized: (d.ySumatoria - minY) / (maxY - minY)
    }));
}

/**
 * Agrupa los datos normalizados y calcula el promedio de Y para cada rango de X.
 * Replica la función AVERAGEIFS de Excel.
 * @param {object[]} normalizedData - Los datos normalizados.
 * @param {number} binSize - El tamaño del rango (0.1 o 0.05).
 * @returns {object[]} Un array con los datos agrupados.
 */
function binData(normalizedData, binSize) {
    const binned = [];
    // Usamos toFixed para evitar problemas de precisión con punto flotante
    for (let xa = 0; xa < 1.0; xa = parseFloat((xa + binSize).toFixed(4))) {
        const xb = xa + binSize;
        const valuesInBin = normalizedData.filter(d =>
            d.xNormalized >= xa && d.xNormalized < xb
        );

        if (valuesInBin.length > 0) {
            const sumY = valuesInBin.reduce((acc, curr) => acc + curr.yNormalized, 0);
            const avgY = sumY / valuesInBin.length;
            binned.push({
                xa: xa,
                xb: xb,
                xCenter: (xa + xb) / 2,
                yAverage: avgY
            });
        }
    }
    return binned;
}

/**
 * Renderiza todas las tablas y gráficos en el DOM.
 */
function displayResults(coefficients, normalizedData, binnedData01, binnedData005) {
    // Generar Tablas
    createTable('coefficients-table', coefficients.map(row => row.map(c => c.toFixed(5))), []);
    createTable('normalized-table-container', normalizedData.map(d => [d.xNormalized.toFixed(5), d.yNormalized.toFixed(5)]), ["X normalizado", "Y normalizado"]);
    createTable('range-01-table-container', binnedData01.map(d => [d.xa, d.xb, d.xCenter.toFixed(3), d.yAverage.toFixed(8)]), ["Xa", "Xb", "X centro", "Y promedio"]);
    createTable('range-005-table-container', binnedData005.map(d => [d.xa, d.xb, d.xCenter.toFixed(3), d.yAverage.toFixed(8)]), ["Xa", "Xb", "X centro", "Y promedio"]);

    // Generar Gráficos
    plotNormalized(normalizedData);
    plotBinned(binnedData01, 'range-01-chart', 'Y promedio, rango 0.1');
    plotBinned(binnedData005, 'range-005-chart', 'Y promedio, rango 0.05');
    plotCombined(normalizedData, binnedData01, binnedData005);
}

/**
 * Ayudante para crear y mostrar una tabla en el DOM.
 * @param {string} containerId - ID del div contenedor.
 * @param {any[][]} data - Array de filas de datos.
 * @param {string[]} headers - Array de encabezados de la tabla.
 */
function createTable(containerId, data, headers) {
    const container = document.getElementById(containerId);
    let tableHTML = '<table>';
    if (headers.length > 0) {
        tableHTML += `<thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>`;
    }
    tableHTML += '<tbody>';
    data.forEach(row => {
        tableHTML += `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`;
    });
    tableHTML += '</tbody></table>';
    // Si el contenedor es el principal de coeficientes, lo reemplaza. Si no, lo anexa después del h3.
    if(containerId === 'coefficients-table'){
        container.innerHTML = tableHTML;
    } else {
        const existingTable = container.querySelector('table');
        if (existingTable) existingTable.remove();
        container.insertAdjacentHTML('beforeend', tableHTML);
    }
}

// --- Funciones de Gráficos con Plotly ---

function plotNormalized(data) {
    const trace = {
        x: data.map(d => d.xNormalized),
        y: data.map(d => d.yNormalized),
        mode: 'lines',
        line: { color: '#007bff' }
    };
    const layout = {
        title: 'Y Normalizado',
        xaxis: { title: 'X Normalizado' },
        yaxis: { title: 'Y Normalizado' }
    };
    Plotly.newPlot('normalized-chart', [trace], layout);
}

function plotBinned(data, elementId, title) {
    const trace = {
        x: data.map(d => d.xCenter),
        y: data.map(d => d.yAverage),
        mode: 'lines',
        line: { color: '#1f77b4', width: 2.5,shape: 'spline', smoothing: 1.0}
    };
    const layout = {
        title: title,
        xaxis: { range: [0, 1] },
        yaxis: { range: [Math.min(0, ...data.map(d => d.yAverage)), Math.max(1, ...data.map(d => d.yAverage))] }
    };
    Plotly.newPlot(elementId, [trace], layout);
}

function plotCombined(normalized, binned01, binned005) {
    const trace1 = {
        x: normalized.map(d => d.xNormalized),
        y: normalized.map(d => d.yNormalized),
        mode: 'lines',
        name: 'Y normalizado',
        line: { color: 'deepskyblue', width: 2.5,shape: 'spline', smoothing: 1.0 }
    };
    const trace2 = {
        x: binned01.map(d => d.xCenter),
        y: binned01.map(d => d.yAverage),
        mode: 'lines',
        name: 'Rango 0.1',
        line: { color: 'darkorange', width: 3,shape: 'spline', smoothing: 1.0 }
    };
    const trace3 = {
        x: binned005.map(d => d.xCenter),
        y: binned005.map(d => d.yAverage),
        mode: 'lines',
        name: 'Rango 0.05',
        line: { color: 'limegreen', width: 2,shape: 'spline', smoothing: 1.0 }
    };
    const layout = {
        title: 'Combinación de los tres gráficos',
        xaxis: { title: 'X normalizado', gridcolor: '#444' },
        yaxis: { title: 'Y normalizado', gridcolor: '#444' },
        plot_bgcolor: '#222',
        paper_bgcolor: '#222',
        font: { color: '#fff' },
        legend: {
            orientation: "h",
            yanchor: "bottom",
            y: 1.02,
            xanchor: "right",
            x: 1
        }
    };
    Plotly.newPlot('combined-chart', [trace1, trace2, trace3], layout);
}

// Ejecuta la función por primera vez cuando la página termina de cargar.
window.onload = runAnalysis;