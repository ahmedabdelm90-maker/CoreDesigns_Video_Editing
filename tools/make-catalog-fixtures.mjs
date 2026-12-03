// Generates the sample store exports used by tests/catalog.test.ts and the browser QA. Run: node tools/make-catalog-fixtures.mjs [outDir]
import fs from 'node:fs'; import path from 'node:path';
import XLSX from '@e965/xlsx';
const out = process.argv[2] ?? 'tests/fixtures/catalog'; fs.mkdirSync(out, { recursive: true });
const csv = (rows) => '﻿' + rows.map((r) => r.map((c) => (/[",\n]/.test(String(c ?? '')) ? `"${String(c).replace(/"/g, '""')}"` : (c ?? ''))).join(',')).join('\r\n');
const w = (n, rows) => fs.writeFileSync(path.join(out, n), csv(rows));

// ---- Shopify (Handle-based; variant rows repeat the handle; extra image rows)
const sh = [['Handle', 'Title', 'Body (HTML)', 'Vendor', 'Product Category', 'Type', 'Tags', 'Option1 Name', 'Option1 Value', 'Option2 Name', 'Option2 Value', 'Variant SKU', 'Variant Inventory Qty', 'Variant Price', 'Variant Compare At Price', 'Cost per item', 'Image Src', 'Status']];
const tee = (c, s, sku, price, qty) => [c, s, sku, qty, price];
sh.push(['oversize-tee', 'Oversize T-Shirt', '<p>Heavy cotton oversize tee</p>', 'Nova', 'Apparel > Clothing > Shirts', 'T-Shirts', 'summer,cotton', 'Color', 'Black', 'Size', 'Medium', 'TEE-BLK-M', '12', '450', '', '200', 'https://cdn.example.com/tee-black.jpg', 'active']);
sh.push(['oversize-tee', '', '', '', '', '', '', '', 'Black', '', 'Large', 'TEE-BLK-L', '8', '450', '', '200', '', '']);
sh.push(['oversize-tee', '', '', '', '', '', '', '', 'White', '', 'Medium', 'TEE-WHT-M', '0', '480', '550', '210', '', '']);
sh.push(['oversize-tee', '', '', '', '', '', '', '', 'White', '', 'Large', 'TEE-WHT-L', '5', '480', '550', '210', '', '']);
sh.push(['oversize-tee', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'https://cdn.example.com/tee-back.jpg', '']);
sh.push(['classic-cap', 'Classic Cap', 'Adjustable cap', 'Nova', 'Apparel > Accessories', 'Caps', 'cap', 'Title', 'Default Title', '', '', 'CAP-1', '30', '199', '', '80', 'https://cdn.example.com/cap.jpg', 'active']);
sh.push(['denim-jacket', 'Denim Jacket', 'Winter jacket', 'Nova', 'Apparel > Clothing > Jackets', 'Jackets', '', 'Size', 'M', '', '', 'JKT-M', '4', '1200', '1500', '600', 'https://cdn.example.com/jkt.jpg', 'draft']);
sh.push(['denim-jacket', '', '', '', '', '', '', 'Size', 'L', '', '', 'JKT-L', '2', '1200', '1500', '600', '', '']);
w('shopify.csv', sh);

// ---- WooCommerce (variable parent + variation rows referencing the parent by "id:")
w('woocommerce.csv', [['ID', 'Type', 'SKU', 'Name', 'Published', 'Short description', 'Description', 'In stock?', 'Stock', 'Regular price', 'Sale price', 'Categories', 'Tags', 'Images', 'Parent', 'Attribute 1 name', 'Attribute 1 value(s)', 'Attribute 2 name', 'Attribute 2 value(s)'],
  ['101', 'variable', 'HOOD', 'Cotton Hoodie', '1', 'Soft hoodie', 'Long description', '1', '', '', '', 'Clothing > Hoodies, Winter', 'warm', 'https://shop.example.com/h1.jpg, https://shop.example.com/h2.jpg', '', 'Color', 'Grey, Navy', 'Size', 'M, L'],
  ['102', 'variation', 'HOOD-G-M', 'Cotton Hoodie - Grey, M', '1', '', '', '1', '10', '900', '', '', '', '', 'id:101', 'Color', 'Grey', 'Size', 'M'],
  ['103', 'variation', 'HOOD-G-L', 'Cotton Hoodie - Grey, L', '1', '', '', '1', '6', '900', '750', '', '', '', 'id:101', 'Color', 'Grey', 'Size', 'L'],
  ['104', 'variation', 'HOOD-N-M', 'Cotton Hoodie - Navy, M', '1', '', '', '1', '3', '950', '', '', '', '', 'id:101', 'Color', 'Navy', 'Size', 'M'],
  ['105', 'simple', 'SOCKS', 'Sport Socks', '1', '', 'Pack of 3', '1', '100', '120', '99', 'Clothing > Accessories', '', 'https://shop.example.com/s.jpg', '', '', '', '', ''],
  ['106', 'variation', 'LOST-1', 'Orphan variation', '1', '', '', '1', '1', '50', '', '', '', '', 'id:999', 'Size', 'S', '', '']]);

// ---- Custom English CSV with every kind of problem
w('custom-problems.csv', [['Product Name', 'SKU', 'Category', 'Price', 'Cost', 'Stock', 'Image URL', 'Status', 'Currency'],
  ['Wooden Chair', 'CH-1', 'Furniture > Chairs', '1,250.50', '600', '10', 'https://img.example.com/c.jpg', 'active', 'EGP'],
  ['Wooden Chair Duplicate', 'CH-1', 'Furniture > Chairs', '1300', '600', '5', '', 'active', 'EGP'],
  ['', 'NONAME-1', 'Furniture', '300', '', '1', '', 'active', 'EGP'],
  ['Bad Price Table', 'TB-1', 'Furniture > Tables', 'abc', '', '2', '', 'active', 'EGP'],
  ['Negative Lamp', 'LP-1', 'Lighting', '-50', '', '2', '', 'active', 'EGP'],
  ['No Price Sofa', 'SF-1', 'Furniture > Sofas', '', '', '3', 'not-a-url', 'active', 'EGP'],
  ['Stock Issue Desk', 'DK-1', '', '2500', '1000', 'many', '', 'weird-status', 'EGP'],
  ['Dollar Item', 'DL-1', 'Imports', '40', '', '1', '', 'active', 'USD'],
  ['Free Gift', 'GF-1', 'Imports', '0', '', '1', '', 'active', 'EGP']]);

// ---- Arabic Excel with two worksheets, Arabic digits
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['اسم المنتج', 'كود المنتج', 'التصنيف', 'السعر', 'السعر قبل الخصم', 'سعر التكلفة', 'الكمية', 'صورة المنتج', 'اللون', 'المقاس', 'رقم المنتج'],
  ['قميص قطن', 'QM-1-S', 'رجالي > قمصان', '٣٥٠', '', '١٥٠', '١٠', 'https://cdn.example.com/q1.jpg', 'أبيض', 'S', 'P-1'],
  ['قميص قطن', 'QM-1-M', 'رجالي > قمصان', '٣٥٠', '', '١٥٠', '٧', '', 'أبيض', 'M', 'P-1'],
  ['حذاء رياضي', 'SH-9', 'رجالي > أحذية', '١٬٢٠٠', '١٬٥٠٠', '٦٠٠', '٥', 'https://cdn.example.com/q2.jpg', '', '', 'P-2']]), 'منتجات');
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['اسم المنتج', 'كود المنتج', 'التصنيف', 'السعر', 'الكمية'], ['حقيبة يد', 'BG-1', 'نسائي > حقائب', '٤٥٠', '٣']]), 'نسائي');
fs.writeFileSync(path.join(out, 'arabic-store.xlsx'), XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));

// ---- Legacy .xls (BIFF8)
const wb2 = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb2, XLSX.utils.aoa_to_sheet([['Product Name', 'SKU', 'Category', 'Price', 'Stock'], ['Legacy Lamp', 'LL-1', 'Lighting', '320', '4'], ['Legacy Rug', 'LR-1', 'Decor', '1500', '2']]), 'Sheet1');
fs.writeFileSync(path.join(out, 'legacy.xls'), XLSX.write(wb2, { type: 'buffer', bookType: 'biff8' }));

// ---- Salla-style (Arabic headers; best-effort adapter)
w('salla-style.csv', [['أسم المنتج', 'تصنيف المنتج', 'نوع المنتج', 'سعر المنتج', 'السعر المخفض', 'سعر التكلفة', 'الكمية', 'رمز المنتج sku', 'هل المنتج مفعل؟', 'صورة المنتج'],
  ['عطر ليل', 'عطور', 'منتج جاهز', '600', '480', '250', '20', 'PRF-1', 'نعم', 'https://cdn.salla.example/p1.jpg'],
  ['بخور ملكي', 'بخور', 'منتج جاهز', '300', '', '120', '0', 'BKH-1', 'لا', '']]);

// ---- Same SKUs as shopify.csv but new prices → "update existing" scenario
const up = sh.map((r) => [...r]); up[1][13] = '420'; up[2][13] = '420'; w('shopify-newer.csv', up);

// ---- Template-compatible file
w('template-filled.csv', [['Product Name', 'Product ID', 'SKU', 'Category', 'Subcategory', 'Description', 'Selling Price', 'Original Price', 'Cost', 'Currency', 'Stock', 'Product URL', 'Image URL', 'Parent Product ID', 'Color', 'Size', 'Status'],
  ['Basic Mug', 'M1', 'MUG-1', 'Home', 'Kitchen', 'Ceramic mug', '90', '120', '40', 'EGP', '50', 'https://shop.example.com/mug', 'https://cdn.example.com/mug.jpg', '', '', '', 'active'],
  ['Basic Mug - Blue', 'M1-B', 'MUG-1-B', '', '', '', '90', '', '40', 'EGP', '20', '', '', 'M1', 'Blue', '', 'active'],
  ['Basic Mug - Red', 'M1-R', 'MUG-1-R', '', '', '', '95', '', '40', 'EGP', '30', '', '', 'M1', 'Red', '', 'active']]);
console.log('fixtures →', out);
