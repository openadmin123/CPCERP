const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const divs = content.match(/<div/g) || [];
const closedDivs = content.match(/<\/div>/g) || [];
console.log("Divs: ", divs.length, "Closed: ", closedDivs.length);

const frags = content.match(/<>/g) || [];
const closedFrags = content.match(/<\/>/g) || [];
console.log("Frags: ", frags.length, "Closed: ", closedFrags.length);

