import jsPDF from 'jspdf';

type Company = {
  name: string; website: string; mobile: string; email: string; establishmentDate: string; cin: string;
  hrName: string; hrEmail: string; puneAddress: string; mumbaiAddress: string;
};
type ContactRef = { role: string; name: string; employeeId: string; mobileNo: string; email: string; designation: string; location: string };

const M = 15; // page margin (mm)
const W = 210 - M * 2;
const INK: [number, number, number] = [17, 24, 39];
const MUTED: [number, number, number] = [107, 114, 128];
const LINE: [number, number, number] = [229, 231, 235];

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/** Vector (selectable text) single-page A4 of the Company Information page. */
export async function downloadCompanyInfoPdf(company: Company, refs: ContactRef[]) {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const text = (s: string, x: number, y: number, size: number, color = INK, style: 'normal' | 'bold' = 'normal') => {
    pdf.setFont('helvetica', style).setFontSize(size).setTextColor(...color);
    pdf.text(s, x, y);
  };

  // Letterhead
  const logo = await loadImage('/adysun-logo.png');
  if (logo) pdf.addImage(logo, 'PNG', M, M, 16, 16);
  text(company.name, M + 20, M + 7, 16, INK, 'bold');
  text(`${company.website}  ·  ${company.email}  ·  ${company.mobile}`, M + 20, M + 13, 9, MUTED);
  pdf.setFillColor(37, 99, 235).rect(M, M + 20, W, 0.8, 'F');

  text('Company Information', M, M + 31, 13, INK, 'bold');
  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
  pdf.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...MUTED);
  pdf.text(`Generated ${today}`, M + W, M + 31, { align: 'right' });

  let y = M + 42;
  const section = (title: string, color: [number, number, number]) => {
    pdf.setFillColor(...color).rect(M, y - 4, 1.2, 5.5, 'F');
    text(title, M + 3.5, y, 11, INK, 'bold');
    y += 8;
  };
  // label-over-value cells, `cols` per row
  const fields = (rows: [string, string][], cols: number) => {
    const cw = W / cols;
    rows.forEach(([label, value], i) => {
      const x = M + (i % cols) * cw;
      const ry = y + Math.floor(i / cols) * 15;
      text(label.toUpperCase(), x, ry, 7.5, MUTED, 'bold');
      pdf.setFont('helvetica', 'normal').setFontSize(10.5);
      text(pdf.splitTextToSize(value || '-', cw - 4)[0], x, ry + 5.5, 10.5);
    });
    y += Math.ceil(rows.length / cols) * 15 + 3;
  };
  const divider = () => {
    pdf.setDrawColor(...LINE).setLineWidth(0.2).line(M, y - 3, M + W, y - 3);
    y += 5;
  };

  section('Company', [59, 130, 246]);
  fields([
    ['Company Name', company.name], ['Website', company.website], ['Mobile No', company.mobile],
    ['Email', company.email], ['Establishment Date', company.establishmentDate], ['CIN', company.cin],
  ], 3);
  divider();

  section('HR', [34, 197, 94]);
  fields([['Name', company.hrName], ['Mobile No', company.mobile], ['Email', company.hrEmail]], 3);
  divider();

  section('Company Address', [168, 85, 247]);
  const half = W / 2;
  let addrH = 0;
  ([['Pune Office (Head Office)', company.puneAddress], ['Mumbai Office', company.mumbaiAddress]] as const).forEach(([label, addr], i) => {
    const x = M + i * half;
    text(label.toUpperCase(), x, y, 7.5, MUTED, 'bold');
    pdf.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...INK);
    const lines = pdf.splitTextToSize(addr.replace(/\n/g, ', '), half - 8);
    pdf.text(lines, x, y + 5, { lineHeightFactor: 1.4 });
    addrH = Math.max(addrH, 5 + lines.length * 4.9);
  });
  y += addrH + 5;
  divider();

  section('Contact Reference', [249, 115, 22]);
  const cols: [string, keyof ContactRef, number][] = [
    ['Role', 'role', 21], ['Name', 'name', 27], ['Emp ID', 'employeeId', 14], ['Mobile No', 'mobileNo', 20],
    ['Email', 'email', 52], ['Designation', 'designation', 31], ['Location', 'location', 15],
  ];
  const rowH = 9;
  const tableTop = y;
  pdf.setFillColor(243, 244, 246).rect(M, y, W, rowH, 'F');
  let x = M;
  for (const [h, , w] of cols) {
    text(h, x + 2, y + 6, 8, INK, 'bold');
    x += w;
  }
  y += rowH;
  refs.forEach((r, i) => {
    // Wrap each cell (max 2 lines); the row grows to fit the tallest cell.
    const cells = cols.map(([, key, w]) => {
      pdf.setFont('helvetica', key === 'role' ? 'bold' : 'normal').setFontSize(8);
      return pdf.splitTextToSize(String(r[key] || '-'), w - 3).slice(0, 2) as string[];
    });
    const h = Math.max(rowH, Math.max(...cells.map((c) => c.length)) * 3.6 + 5.4);
    if (i % 2) pdf.setFillColor(249, 250, 251).rect(M, y, W, h, 'F');
    x = M;
    cols.forEach(([, key, w], c) => {
      pdf.setFont('helvetica', key === 'role' ? 'bold' : 'normal').setFontSize(8).setTextColor(...(key === 'role' ? MUTED : INK));
      pdf.text(cells[c], x + 2, y + 6, { lineHeightFactor: 1.3 });
      x += w;
    });
    y += h;
  });
  pdf.setDrawColor(...LINE).setLineWidth(0.2).rect(M, tableTop, W, y - tableTop);

  // Footer
  pdf.setDrawColor(...LINE).line(M, 297 - M - 5, M + W, 297 - M - 5);
  text(`${company.name}  ·  CIN ${company.cin}`, M, 297 - M, 8, MUTED);
  pdf.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED);
  pdf.text('For employee reference only', M + W, 297 - M, { align: 'right' });

  pdf.save('Adysun_Company_Information.pdf');
}
