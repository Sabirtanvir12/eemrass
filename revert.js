const fs = require('fs');
const files = [
  'public/admin/dashboard.html',
  'public/admin/products.html',
  'public/admin/categories.html',
  'public/admin/admins.html'
];
files.forEach(f => {
  let c = fs.readFileSync(f, 'utf8');
  c = c.replace(/ data-label="[^"]*"/g, '');
  c = c.replace(/ class="hide-mobile"/g, '');
  c = c.replace(/"hide-mobile"/g, '""');
  fs.writeFileSync(f, c);
  console.log('Restored: ' + f);
});
