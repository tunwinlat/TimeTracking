import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';

interface Risk {
  id: string;
  title: string;
  description: string;
  likelihood: number;
  impact: number;
  mitigationPlan: string;
  status: string;
  timeTracked?: number;
}

interface ExportOptions {
  projectName: string;
  risks: Risk[];
}

// Add types for jspdf-autotable as they are not automatically picked up
declare module 'jspdf' {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
  }
}

export const exportRisksToPDF = async ({ projectName, risks }: ExportOptions) => {
  const doc = new jsPDF();
  const now = new Date();
  const dateString = format(now, 'PPP p');

  // Colors
  const colors: Record<string, [number, number, number]> = {
    critical: [239, 68, 68], // #ef4444
    high: [249, 115, 22],   // #f97316
    medium: [234, 179, 8],  // #eab308
    low: [34, 197, 94],     // #22c55e
    slate: [71, 85, 105],   // #475569
    lightSlate: [248, 250, 252] // #f8fafc
  };

  // 1. Header
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text('Risk Management Report', 14, 22);
  
  doc.setFontSize(10);
  doc.setTextColor(colors.slate[0], colors.slate[1], colors.slate[2]);
  doc.text(`Project: ${projectName}`, 14, 30);
  doc.text(`Generated: ${dateString}`, 14, 35);
  
  // Stats line
  const mitigatedCount = risks.filter(r => r.status === 'mitigated' || r.status === 'closed').length;
  doc.setFont('helvetica', 'bold');
  doc.text(`Status Summary: ${mitigatedCount} of ${risks.length} Risks Mitigated`, 14, 45);
  doc.setFont('helvetica', 'normal');

  // 2. Risk Heatmap Section
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Risk Heatmap (Impact vs. Likelihood)', 14, 60);

  const startX = 14;
  const startY = 70;
  const cellSize = 12;
  const gridWidth = cellSize * 5;

  // Draw 5x5 Grid
  for (let l = 1; l <= 5; l++) { // Likelihood (Vertical)
    for (let i = 1; i <= 5; i++) { // Impact (Horizontal)
      const x = startX + (i - 1) * cellSize + 15; // +15 for Y axis labels
      const y = startY + (5 - l) * cellSize;
      
      const score = l * i;
      let fillColor;
      if (score >= 20) fillColor = colors.critical;
      else if (score >= 12) fillColor = colors.high;
      else if (score >= 6) fillColor = colors.medium;
      else fillColor = colors.low;

      doc.setFillColor(fillColor[0], fillColor[1], fillColor[2]);
      doc.rect(x, y, cellSize, cellSize, 'F');
      
      // Count risks in this cell
      const matchingRisks = risks.filter(r => r.likelihood === l && r.impact === i);
      if (matchingRisks.length > 0) {
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.text(matchingRisks.length.toString(), x + cellSize/2, y + cellSize/2 + 2, { align: 'center' });
      }
    }
  }

  // Grid Labels
  doc.setTextColor(colors.slate[0], colors.slate[1], colors.slate[2]);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  
  // X-Axis (Impact)
  doc.text('Impact (1-5) ->', startX + 15 + gridWidth/2, startY + gridWidth + 8, { align: 'center' });
  for (let i = 1; i <= 5; i++) {
    doc.text(i.toString(), startX + 15 + (i-1)*cellSize + cellSize/2, startY + gridWidth + 4, { align: 'center' });
  }

  // Y-Axis (Likelihood)
  doc.text('Likelihood (1-5) ->', startX + 6, startY + gridWidth/2, { angle: 90, align: 'center' });
  for (let l = 1; l <= 5; l++) {
    doc.text(l.toString(), startX + 13, startY + (5-l)*cellSize + cellSize/2 + 1, { angle: 0, align: 'right' });
  }

  // 3. Risk Mitigation Register Section
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Risk Mitigation Register', 14, 150);

  const tableData = risks.map(risk => {
    const score = risk.likelihood * risk.impact;
    let priority = 'Low';
    if (score >= 20) priority = 'CRITICAL';
    else if (score >= 12) priority = 'High';
    else if (score >= 6) priority = 'Medium';

    const hours = Math.floor((risk.timeTracked || 0) / 3600);
    const mins = Math.floor(((risk.timeTracked || 0) % 3600) / 60);
    const timeStr = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

    return [
      risk.title,
      `${risk.likelihood} x ${risk.impact} (${priority})`,
      risk.status.charAt(0).toUpperCase() + risk.status.slice(1),
      timeStr,
      risk.mitigationPlan || 'No plan defined'
    ];
  });

  autoTable(doc, {
    startY: 155,
    head: [['Risk Title', 'Severity', 'Status', 'Time Tracked', 'Mitigation Plan']],
    body: tableData,
    theme: 'striped',
    headStyles: { 
      fillColor: [15, 23, 42], // Slate-900
      textColor: [255, 255, 255],
      fontSize: 9,
      fontStyle: 'bold',
      cellPadding: { top: 4, bottom: 4, left: 4, right: 4 }
    },
    columnStyles: {
      0: { cellWidth: 40, fontStyle: 'bold' },
      1: { cellWidth: 30 },
      2: { cellWidth: 20 },
      3: { cellWidth: 25 },
      4: { cellWidth: 'auto' }
    },
    styles: {
      fontSize: 8,
      cellPadding: 4,
    },
    alternateRowStyles: {
      fillColor: colors.lightSlate
    },
    margin: { top: 20 },
    didDrawPage: (data: any) => {
      // Small footer on each page
      doc.setFontSize(8);
      doc.setTextColor(colors.slate[0], colors.slate[1], colors.slate[2]);
      doc.text(
        `Page ${data.pageNumber} - ${projectName} Risk Report`,
        doc.internal.pageSize.width / 2,
        doc.internal.pageSize.height - 10,
        { align: 'center' }
      );
    }
  });

  // Save the PDF
  const filename = `Risks_${projectName.replace(/[^a-z0-9]/gi, '_')}_${format(now, 'yyyy-MM-dd')}.pdf`;
  doc.save(filename);
};
