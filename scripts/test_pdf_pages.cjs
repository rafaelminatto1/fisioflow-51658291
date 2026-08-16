const fs = require('fs');
const path = require('path');

const pdfPath = path.resolve(__dirname, '../FisioFlow_Guia_MCP_Clinico_v2.pdf');
const content = fs.readFileSync(pdfPath, 'utf-8');
const matches = content.match(/\/Type\s*\/Page\b/g);
console.log('Número de páginas no PDF v2:', matches ? matches.length : 'indeterminado');
