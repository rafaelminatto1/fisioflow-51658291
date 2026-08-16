const fs = require('fs');
const path = require('path');

const pdfPath = path.resolve(__dirname, '../FisioFlow_Guia_MCP_Clinico.pdf');
const content = fs.readFileSync(pdfPath, 'utf-8');
const matches = content.match(/\/Type\s*\/Page\b/g);
console.log('Número de páginas no PDF:', matches ? matches.length : 'indeterminado');
