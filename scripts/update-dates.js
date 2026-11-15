const fs = require('fs');
let code = fs.readFileSync('scripts/generate-booking-excel.js', 'utf8');

code = code.replace(/Month:\s*'October'/g, "Month: 'November'");
code = code.replace(/AppointmentDate:\s*'10'/g, "AppointmentDate: '13'");
code = code.replace(/AppointmentDate:\s*'11'/g, "AppointmentDate: '14'");
code = code.replace(/AppointmentDate:\s*'12'/g, "AppointmentDate: '16'");

fs.writeFileSync('scripts/generate-booking-excel.js', code, 'utf8');
console.log('Updated scripts/generate-booking-excel.js successfully.');

