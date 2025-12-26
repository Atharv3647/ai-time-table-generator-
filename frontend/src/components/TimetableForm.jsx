import React, { useState } from 'react';
import FileUpload from './FileUpload';
import './TimetableForm.css';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const initialSubject = {
  code: '',
  name: '',
  faculty: [''],
  type: 'Theory',
  room_type: 'Theory',
  duration: 50,
  min_per_week: 3,
  max_per_week: 5,
  required_room: '',
  batches: [],
  is_mentor: false
};

const initialRoom = {
  name: '',
  type: 'Theory',
  capacity: 30,
};

const initialFaculty = {
  abbr: '',
  name: '',
  max_per_day: 5,
  max_per_week: 25,
  availability: [0, 1, 2, 3, 4],
};

const initialFormData = {
  university: '',
  department: '',
  academic_year: '',
  term: '',
  effective_from: '',
  effective_to: '',
  divisions: [{ name: '', batches: [''] }],
  faculty: [{ ...initialFaculty }],
  rooms: [{ ...initialRoom }],
  subjects: [{ ...initialSubject }],
};

const TIME_SLOTS = [
  "08:50-09:40",
  "09:40-10:30",
  "10:30-11:20",
  "11:20-12:10",
  "12:10-01:00",
  "01:00-01:40",
  "01:40-02:30",
  "02:30-03:20",
  "03:20-04:10"
];

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export default function TimetableForm() {
  // State management
  const [formData, setFormData] = useState(initialFormData);
  const [generatedTimetable, setGeneratedTimetable] = useState(null);
  const [mentorBatches, setMentorBatches] = useState([]);
  const [undoStack, setUndoStack] = useState([]);
  const [logoFile, setLogoFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedDivision, setSelectedDivision] = useState(null);
  

  // Logo upload handler
  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setLogoFile(reader.result);
      reader.readAsDataURL(file);
    }
  };

  // Basic form handlers
  const handleChange = (field, value) => {
    setUndoStack(prev => [...prev, JSON.parse(JSON.stringify(formData))]);
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const updateFormDataArray = (key, index, field, value) => {
    setUndoStack(prev => [...prev, JSON.parse(JSON.stringify(formData))]);
    const updated = [...formData[key]];
    updated[index] = { ...updated[index], [field]: value };
    setFormData({ ...formData, [key]: updated });
  };

  // Division and batch handlers
  const handleDivisionChange = (index, value) => {
    setUndoStack(prev => [...prev, JSON.parse(JSON.stringify(formData))]);
    const updated = [...formData.divisions];
    updated[index] = { ...updated[index], name: value };
    setFormData({ ...formData, divisions: updated });
  };

  const handleBatchChange = (divIndex, batchIndex, value) => {
    setUndoStack(prev => [...prev, JSON.parse(JSON.stringify(formData))]);
    const updated = [...formData.divisions];
    updated[divIndex] = {
      ...updated[divIndex],
      batches: updated[divIndex].batches.map((batch, i) =>
        i === batchIndex ? value : batch
      )
    };
    setFormData({ ...formData, divisions: updated });
  };

  // Array addition handlers
  const addToArray = (key, template) => {
    setUndoStack(prev => [...prev, JSON.parse(JSON.stringify(formData))]);
    setFormData(prev => ({
      ...prev,
      [key]: [...prev[key], { ...template }],
    }));
  };

  const addDivision = () => {
    addToArray('divisions', { name: '', batches: [''] });
  };

  const addBatchToDivision = (divIndex) => {
    setUndoStack(prev => [...prev, JSON.parse(JSON.stringify(formData))]);
    const updated = [...formData.divisions];
    updated[divIndex] = {
      ...updated[divIndex],
      batches: [...updated[divIndex].batches, '']
    };
    setFormData({ ...formData, divisions: updated });
  };

  // Subject handlers
  const handleSubjectChange = (index, field, value) => {
    if (field === 'faculty' && typeof value === 'object') {
      updateFormDataArray('subjects', index, field, value);
    } else {
      updateFormDataArray('subjects', index, field, value);
    }
  };

  const addSubject = () => {
    addToArray('subjects', initialSubject);
  };

  const addBatchToSubject = (subjectIndex) => {
    setUndoStack(prev => [...prev, JSON.parse(JSON.stringify(formData))]);
    const updated = [...formData.subjects];
    updated[subjectIndex] = {
      ...updated[subjectIndex],
      batches: [
        ...(updated[subjectIndex].batches || []),
        { name: '', faculty: '', room: '' }
      ]
    };
    setFormData({ ...formData, subjects: updated });
  };

  const handleLabBatchChange = (subjectIndex, batchIndex, field, value) => {
    setUndoStack(prev => [...prev, JSON.parse(JSON.stringify(formData))]);
    const updated = [...formData.subjects];
    updated[subjectIndex] = {
      ...updated[subjectIndex],
      batches: updated[subjectIndex].batches.map((batch, i) =>
        i === batchIndex ? { ...batch, [field]: value } : batch
      )
    };
    setFormData({ ...formData, subjects: updated });
  };

  // Room and faculty handlers
  const handleRoomChange = (index, field, value) => {
    updateFormDataArray('rooms', index, field,
      field === 'capacity' ? parseInt(value) || 0 : value
    );
  };

  const handleFacultyChange = (index, field, value) => {
    const val = field === 'availability'
      ? value.split(',').map(v => parseInt(v.trim())).filter(v => !isNaN(v))
      : value;
    updateFormDataArray('faculty', index, field, val);
  };

  const addRoom = () => {
    addToArray('rooms', initialRoom);
  };

  const addFaculty = () => {
    addToArray('faculty', initialFaculty);
  };

  // Undo and reset handlers
  const undoLastChange = () => {
    if (undoStack.length > 0) {
      const previous = undoStack[undoStack.length - 1];
      setUndoStack(undoStack.slice(0, -1));
      setFormData(previous);
    }
  };

  const resetForm = () => {
    setUndoStack(prev => [...prev, JSON.parse(JSON.stringify(formData))]);
    setFormData(initialFormData);
    setMentorBatches([]);
    setGeneratedTimetable(null);
    setSelectedDivision(null);
  };

  // Validation
  const validateForm = () => {
    const { university, department, divisions, subjects, rooms, faculty } = formData;
    if (!university || !department) return false;
    if (!divisions.length || !subjects.length || !rooms.length || !faculty.length) return false;
    return true;
  };

  // Mentor batch handlers
  const handleMentorBatchChange = (index, field, value) => {
    const updated = [...mentorBatches];
    if (field === 'roll_range') {
      if (!updated[index].roll_range) updated[index].roll_range = ['', ''];
      updated[index].roll_range[value.index] = value.val;
    } else {
      updated[index] = { ...updated[index], [field]: value };
    }
    setMentorBatches(updated);
  };

  const addMentorBatch = () => {
    setMentorBatches(prev => [...prev, {
      division: '',
      batch: '',
      mentor: '',
      roll_range: ['', '']
    }]);
  };

  const removeMentorBatch = (index) => {
    setMentorBatches(prev => prev.filter((_, i) => i !== index));
  };

  // Utility functions
  const generateMentorBatches = (divisions) => {
    const mentor_batches = [];
    divisions.forEach(div => {
      (div.batches || []).forEach((batch) => {
        mentor_batches.push({
          division: div.name,
          batch,
          mentor: 'TBD',
          roll_range: [`${batch}-01`, `${batch}-30`]
        });
      });
    });
    return mentor_batches;
  };

  const findBatchGrid = (batch) => {
    if (!generatedTimetable) return null;

    for (const divData of Object.values(generatedTimetable)) {
      if (divData.batches && divData.batches[batch]) {
        const batchSchedule = divData.batches[batch];
        const grid = [];

        DAY_NAMES.forEach(dayName => {
          if (batchSchedule[dayName]) {
            const daySlots = batchSchedule[dayName];
            if (Array.isArray(daySlots)) {
              const dayRow = daySlots.map((slot, index) => {
                if (index === 5 && (slot === "LUNCH BREAK" || slot === "01:00-01:40")) {
                  return "LUNCH\nBREAK";
                }
                if (slot && slot !== "-") {
                  const parts = slot.split('\n');
                  if (parts.length >= 2) {
                    return `${parts[0]}\n${parts[1]}`;
                  }
                  return slot;
                }
                return '';
              });
              grid.push(dayRow);
            }
          }
        });

        return grid.length > 0 ? grid : null;
      }
    }
    return null;
  };

  const getDivisionBatchGrids = (divisionName) => {
    if (!generatedTimetable || !generatedTimetable[divisionName]) return {};

    const division = formData.divisions.find(d => d.name === divisionName);
    if (!division) return {};

    const batchGrids = {};
    division.batches.forEach(batch => {
      const grid = findBatchGrid(batch);
      if (grid) {
        batchGrids[batch] = grid;
      }
    });

    return batchGrids;
  };

  // PDF Export functions
  const exportDivisionToPDF = (divisionName) => {
    const doc = new jsPDF('l');
    const division = formData.divisions.find(d => d.name === divisionName);
    const batches = division ? division.batches : [];

    if (batches.length === 0) {
      alert('No batches found for this division');
      return;
    }

    const batchGrids = getDivisionBatchGrids(divisionName);
    if (Object.keys(batchGrids).length === 0) {
      alert('No timetable data found for this division');
      return;
    }

    // Add logo if available
    if (logoFile) {
      doc.addImage(logoFile, 'PNG', 20, 5, 30, 15);
      doc.addImage(logoFile, 'PNG', 240, 5, 30, 15);
    }

    // Header information
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(formData.university || 'PIMPRI CHINCHWAD EDUCATION TRUST\'S', 148, 15, { align: 'center' });
    doc.text((formData.department || 'Department Name') + ', ' + (formData.university || 'College Name'), 148, 25, { align: 'center' });

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Academic Year: ${formData.academic_year || '2025-26'}`, 20, 35);
    doc.text(`Term: ${formData.term || '1'}`, 20, 42);
    doc.text('Class Time Table', 148, 42, { align: 'center' });
    doc.text(`Record No.: ${divisionName}DIV${new Date().getFullYear()}`, 240, 35);
    doc.text(`Date: ${new Date().toLocaleDateString('en-GB')}`, 240, 42);

    doc.setFontSize(12);
    doc.text(`Department: ${formData.department || 'Computer Engineering'}`, 20, 55);
    doc.text(`Class: ${formData.academic_year?.split('-')[0] || 'TE'} ${formData.department?.split(' ')[0] || 'Computer'}`, 120, 55);
    doc.text(`Div: ${divisionName}`, 200, 55);
    doc.text(`w.e.f - ${formData.effective_from || new Date().toLocaleDateString('en-GB')}`, 240, 55);

    let currentY = 65;

    // Create timetable table
    const tableHeaders = ['Day\\Time', ...TIME_SLOTS];
    const tableBody = [];

    DAY_NAMES.forEach((dayName, dayIndex) => {
      const dayRow = [dayName];

      TIME_SLOTS.forEach((timeSlot, slotIndex) => {
        if (slotIndex === 5) {
          dayRow.push('LUNCH\nBREAK');
          return;
        }

        const slotActivities = [];
        batches.forEach(batch => {
          const grid = batchGrids[batch];
          if (grid && grid[dayIndex] && grid[dayIndex][slotIndex]) {
            const activity = grid[dayIndex][slotIndex];
            if (activity && activity !== '' && activity !== 'LUNCH\nBREAK') {
              const parts = activity.split('\n');
              if (parts.length >= 2) {
                slotActivities.push(`${parts[0]}(${parts[1]})-${batch}`);
              } else {
                slotActivities.push(`${activity}-${batch}`);
              }
            }
          }
        });

        dayRow.push(slotActivities.length > 0 ? slotActivities.join('\n') : '');
      });

      tableBody.push(dayRow);
    });

    autoTable(doc, {
      startY: currentY,
      head: [tableHeaders],
      body: tableBody,
      theme: 'grid',
      headStyles: {
        fillColor: [220, 53, 69],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
        fontSize: 9
      },
      bodyStyles: {
        fontSize: 8,
        halign: 'center',
        valign: 'middle',
        cellPadding: 2,
        minCellHeight: 20
      },
      alternateRowStyles: { fillColor: [245, 245, 245] },
      styles: {
        lineColor: [0, 0, 0],
        lineWidth: 0.5,
        cellPadding: 2
      },
      columnStyles: {
        0: {
          fontStyle: 'bold',
          fillColor: [220, 53, 69],
          textColor: [255, 255, 255],
          halign: 'center'
        },
        6: {
          fillColor: [255, 193, 7],
          fontStyle: 'bold'
        }
      },
      didDrawCell: function(data) {
        if (data.column.index === 6) {
          doc.setFillColor(255, 193, 7);
        }
      }
    });

    currentY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : currentY + 100;

    // Add faculty information
    const facultyList = formData.faculty || [];
    if (facultyList.length > 0) {
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('Faculty Information:', 20, currentY);
      currentY += 8;

      const facultyHeaders = ['Abbr.', 'Name of Faculty', 'Subject', 'Mentor Batch', 'Roll Range'];
      const facultyBody = [];

      facultyList.forEach((fac) => {
        const mentorInfo = mentorBatches.find(mb => mb.mentor === fac.abbr);
        const facultySubjects = formData.subjects.filter(s =>
          s.faculty && s.faculty.includes(fac.abbr)
        );

        const subjectName = facultySubjects.length > 0 ?
          `${facultySubjects[0].code} - ${facultySubjects[0].name}` : '';

        facultyBody.push([
          fac.abbr || '',
          fac.name || '',
          subjectName || '',
          mentorInfo ? `${mentorInfo.division}-${mentorInfo.batch}` : '',
          mentorInfo ? mentorInfo.roll_range?.join(' TO ') : ''
        ]);
      });

      autoTable(doc, {
        startY: currentY,
        head: [facultyHeaders],
        body: facultyBody,
        theme: 'grid',
        headStyles: {
          fillColor: [220, 53, 69],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 8,
          halign: 'center'
        },
        bodyStyles: {
          fontSize: 7,
          halign: 'center',
          valign: 'middle',
          cellPadding: 2
        },
        styles: {
          lineColor: [0, 0, 0],
          lineWidth: 0.5
        }
      });

      currentY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : currentY + 50;
    }

    // Add signature section
    currentY += 10;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');

    doc.text('_____________________', 30, currentY);
    doc.text('Class Teacher', 30, currentY + 8);

    doc.text('_____________________', 120, currentY);
    doc.text('Department Academic Coordinator', 120, currentY + 8);

    doc.text('_____________________', 210, currentY);
    doc.text('Head of Department', 210, currentY + 8);

    currentY += 20;
    doc.setFontSize(8);
    doc.text(`Rev.: 00    Date: ${new Date().toLocaleDateString('en-GB')}`, 20, currentY);
    doc.text('Page 1 of 1', 250, currentY);

    doc.save(`${divisionName}_division_combined_timetable.pdf`);
  };

  const exportBatchToPDF = (batch) => {
    const doc = new jsPDF('l');

    if (logoFile) {
      doc.addImage(logoFile, 'PNG', 120, 5, 50, 20);
    }

    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(formData.university || 'University Name', 148, 30, { align: 'center' });
    doc.text(formData.department || 'Department Name', 148, 40, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.text(`Batch: ${batch} - Academic Year: ${formData.academic_year || 'N/A'}`, 14, 50);

    const grid = findBatchGrid(batch);
    if (grid && Array.isArray(grid) && grid.length > 0) {
      autoTable(doc, {
        startY: 60,
        head: [['Day/Time', ...TIME_SLOTS]],
        body: grid.map((row, r) => [DAY_NAMES[r] || `Day ${r + 1}`, ...row.map(cell => cell || '')]),
        theme: 'grid',
        headStyles: {
          fillColor: [41, 128, 185],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'center',
          fontSize: 10
        },
        bodyStyles: {
          fontSize: 9,
          halign: 'center',
          valign: 'middle',
          cellPadding: 3,
          minCellHeight: 25
        },
        alternateRowStyles: { fillColor: [245, 245, 245] },
        styles: {
          lineColor: [0, 0, 0],
          lineWidth: 0.5,
          cellPadding: 3
        },
        columnStyles: {
          0: { fontStyle: 'bold', fillColor: [52, 152, 219], textColor: [255, 255, 255] }
        }
      });
    } else {
      doc.setFontSize(12);
      doc.text('No timetable data available for this batch.', 14, 60);
    }

    doc.save(`${batch}_timetable.pdf`);
  };

  const downloadPDF = () => {
    try {
      const doc = new jsPDF('l');
      let currentY = 16;

      if (logoFile) {
        doc.addImage(logoFile, 'PNG', 120, 5, 50, 20);
        currentY = 35;
      }

      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('Complete Timetable', 14, currentY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(12);
      doc.text(`Academic Year: ${formData.academic_year || 'N/A'} | Department: ${formData.department || 'N/A'}`, 14, currentY + 8);
      currentY += 20;

      formData.divisions.forEach((division, divIndex) => {
        if (divIndex > 0) {
          doc.addPage('l');
          currentY = logoFile ? 35 : 16;
        }

        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(`Division: ${division.name}`, 14, currentY);
        currentY += 10;

        division.batches.forEach((batch) => {
          const grid = findBatchGrid(batch);
          if (grid && Array.isArray(grid) && grid.length > 0) {
            doc.setFontSize(12);
            doc.setFont('helvetica', 'normal');
            doc.text(`Batch: ${batch}`, 14, currentY);
            currentY += 10;

            autoTable(doc, {
              head: [['Day/Time', ...TIME_SLOTS]],
              body: grid.map((row, r) => [DAY_NAMES[r] || `Day ${r + 1}`, ...row.map(cell => cell || '')]),
              startY: currentY,
              theme: 'grid',
              headStyles: {
                fillColor: [41, 128, 185],
                textColor: [255, 255, 255],
                fontStyle: 'bold',
                halign: 'center',
                fontSize: 10
              },
              bodyStyles: {
                fontSize: 9,
                halign: 'center',
                valign: 'middle',
                cellPadding: 3,
                minCellHeight: 25
              },
              alternateRowStyles: { fillColor: [245, 245, 245] },
              styles: {
                lineColor: [0, 0, 0],
                lineWidth: 0.5,
                cellPadding: 3
              },
              columnStyles: {
                0: { fontStyle: 'bold', fillColor: [52, 152, 219], textColor: [255, 255, 255] }
              },
              didDrawPage: (data) => {
                currentY = data.cursor.y + 15;
              }
            });

            if (currentY > 150) {
              doc.addPage('l');
              currentY = 20;
            }
          }
        });
      });

      doc.save('complete_timetable.pdf');
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('❌ Error generating PDF. Please try again.');
    }
  };

  // Excel export functions
  const downloadExcel = () => {
    try {
      const wb = XLSX.utils.book_new();
      formData.divisions.forEach(division => {
        division.batches.forEach(batch => {
          const grid = findBatchGrid(batch);
          if (grid && Array.isArray(grid) && grid.length > 0) {
            const rows = grid.map((row, i) => {
              const day = DAY_NAMES[i] || `Day ${i + 1}`;
              const rowData = { 'Day': day };
              row.forEach((cell, idx) => {
                rowData[TIME_SLOTS[idx] || `Time ${idx + 1}`] = cell || '';
              });
              return rowData;
            });
            const ws = XLSX.utils.json_to_sheet(rows);
            XLSX.utils.book_append_sheet(wb, ws, `${division.name}_${batch}`);
          }
        });
      });
      XLSX.writeFile(wb, 'complete_timetable.xlsx');
    } catch (error) {
      console.error('Error generating Excel file:', error);
      alert('❌ Error generating Excel file. Please try again.');
    }
  };

  const exportDivisionToExcel = (divisionName) => {
    const wb = XLSX.utils.book_new();
    const division = formData.divisions.find(d => d.name === divisionName);
    const batches = division ? division.batches : [];

    batches.forEach(batch => {
      const grid = findBatchGrid(batch);
      if (grid && Array.isArray(grid) && grid.length > 0) {
        const rows = grid.map((row, i) => {
          const day = DAY_NAMES[i] || `Day ${i + 1}`;
          const rowData = { 'Day': day };
          row.forEach((cell, idx) => {
            rowData[TIME_SLOTS[idx] || `Time ${idx + 1}`] = cell || '';
          });
          return rowData;
        });
        const ws = XLSX.utils.json_to_sheet(rows);
        XLSX.utils.book_append_sheet(wb, ws, batch);
      }
    });

    XLSX.writeFile(wb, `${divisionName}_timetable.xlsx`);
  };

  // Form preview
  const previewFormData = () => {
    const previewWindow = window.open('', '_blank');
    if (!previewWindow) return;

    const jsonPreview = JSON.stringify(formData, null, 2)
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const html = `
      <html>
        <head>
          <title>Form Preview</title>
          <style>
            body {
              background-color: #0d0d0d;
              color: #eaeaea;
              padding: 20px;
              font-family: monospace;
              line-height: 1.6;
            }
            pre {
              white-space: pre-wrap;
              word-wrap: break-word;
              background: #1a1a1a;
              padding: 20px;
              border-radius: 8px;
              border: 1px solid #333;
            }
            h2 {
              color: #6c5ce7;
              margin-bottom: 15px;
            }
          </style>
        </head>
        <body>
          <h2>🧾 Timetable Form Data Preview</h2>
          <pre>${jsonPreview}</pre>
        </body>
      </html>`;

    previewWindow.document.write(html);
    previewWindow.document.close();
  };

  // Data import handler
 const handleParsedData = (parsed) => {
  if (!parsed || typeof parsed !== 'object') {
    alert('❌ Invalid parsed data.');
    return;
  }

  const safeParsed = {
    ...parsed,
    subjects: (parsed.subjects || []).map(s => ({
      ...initialSubject,
      ...s,
      faculty: Array.isArray(s.faculty) ? s.faculty : [s.faculty || ''],
      batches: Array.isArray(s.batches) ? s.batches : [],
    })),
    faculty: (parsed.faculty || []).map(f => ({
      ...initialFaculty,
      ...f,
      availability: Array.isArray(f.availability) ? f.availability : [0, 1, 2, 3, 4],
    })),
    rooms: (parsed.rooms || []).map(r => ({ ...initialRoom, ...r })),
    divisions: (parsed.divisions || []).map(d => ({
      name: d.name || '',
      batches: Array.isArray(d.batches) ? d.batches : ['']
    })),
    academic_year: parsed.academic_year || '',
    term: parsed.term || '',
    effective_from: parsed.effective_from || '',
    effective_to: parsed.effective_to || ''
  };

  setUndoStack(prev => [...prev, JSON.parse(JSON.stringify(formData))]);

  // ✅ Merge instead of replace
  setFormData(prev => ({
    ...prev,
    university: parsed.university || prev.university,
    department: parsed.department || prev.department,
    academic_year: parsed.academic_year || prev.academic_year,
    term: parsed.term || prev.term,
    effective_from: parsed.effective_from || prev.effective_from,
    effective_to: parsed.effective_to || prev.effective_to,
    divisions: [...(prev.divisions || []), ...(safeParsed.divisions || [])],
    subjects: [...(prev.subjects || []), ...(safeParsed.subjects || [])],
    faculty: [...(prev.faculty || []), ...(safeParsed.faculty || [])],
    rooms: [...(prev.rooms || []), ...(safeParsed.rooms || [])],
  }));

  // Merge mentor batches too
  if (parsed.mentor_batches && Array.isArray(parsed.mentor_batches)) {
    setMentorBatches(prev => [...prev, ...parsed.mentor_batches]);
  }

  alert('✅ Data imported successfully!');
};


  // Main form submission
  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!validateForm()) {
      alert('❌ Please fill in all required fields.');
      return;
    }
    setLoading(true);

    let finalMentorBatches = mentorBatches.length > 0
      ? mentorBatches
      : generateMentorBatches(formData.divisions);

    const payload = {
      ...formData,
      mentor_batches: finalMentorBatches
    };

    try {
      const response = await fetch('http://localhost:5000/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (data.status === 'success') {
        setGeneratedTimetable(data.timetable.divisions || data.timetable || {});
        setMentorBatches(finalMentorBatches);
        // Auto-select first division if available
        if (formData.divisions.length > 0) {
          setSelectedDivision(formData.divisions[0].name);
        }
      } else {
        alert('❌ Error generating timetable: ' + (data.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error generating timetable:', error);
      alert('❌ Failed to connect to the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dark-container">
      <h2>🧠 University Timetable Generator</h2>

      {/* Utility Buttons Section */}
      <div className="section">
        <div className="utility-buttons">
          <button onClick={previewFormData} className="button" type="button">
            👁️ Preview Form
          </button>
          <button
            onClick={undoLastChange}
            className="button"
            type="button"
            disabled={undoStack.length === 0}
          >
            ↶ Undo
          </button>
          <button onClick={resetForm} className="button" type="button">
            🔄 Reset Form
          </button>
        </div>
      </div>

      {/* Logo Upload Section */}
      <div className="section">
        <label className="file-input-container">
          📤 Upload Logo:
          <input
            type="file"
            accept="image/*"
            onChange={handleLogoChange}
            style={{ display: 'none' }}
          />
          <div className="file-input-label">
            {logoFile ? 'Logo uploaded ✓' : 'Click to upload logo'}
          </div>
        </label>
      </div>

      {/* File Upload Section */}
      <div className="section">
        <FileUpload onParsed={handleParsedData} />
      </div>

      {/* Institution Information Section */}
      <div className="section">
        <h2 className="sectionTitle">🏫 Institution Information</h2>
        <div className="grid">
          <div className="input-container">
            <input
              className="input"
              type="text"
              placeholder=" "
              value={formData.university}
              onChange={e => handleChange('university', e.target.value)}
            />
            <label>University Name</label>
          </div>

          <div className="input-container">
            <input
              className="input"
              type="text"
              placeholder=" "
              value={formData.department}
              onChange={e => handleChange('department', e.target.value)}
            />
            <label>Department Name</label>
          </div>

          <div className="input-container">
            <input
              className="input"
              type="text"
              placeholder=" "
              value={formData.academic_year}
              onChange={e => handleChange('academic_year', e.target.value)}
            />
            <label>Academic Year (e.g., 2025-26)</label>
          </div>

          <div className="input-container">
            <input
              className="input"
              type="text"
              placeholder=" "
              value={formData.term}
              onChange={e => handleChange('term', e.target.value)}
            />
            <label>Term</label>
          </div>

          <div className="input-container">
            <input
              className="input"
              type="date"
              placeholder=" "
              value={formData.effective_from}
              onChange={e => handleChange('effective_from', e.target.value)}
            />
            <label>Effective From</label>
          </div>

          <div className="input-container">
            <input
              className="input"
              type="date"
              placeholder=" "
              value={formData.effective_to}
              onChange={e => handleChange('effective_to', e.target.value)}
            />
            <label>Effective To</label>
          </div>
        </div>
      </div>

      {/* Divisions & Batches Section */}
      <div className="section">
        <h3 className="sectionTitle">🏫 Divisions & Batches</h3>
        {formData.divisions.map((division, divIndex) => (
          <div key={divIndex} className="card">
            <div className="input-container">
              <input
                className="input"
                placeholder=" "
                value={division.name}
                onChange={e => handleDivisionChange(divIndex, e.target.value)}
              />
              <label>Division Name (e.g., A, B, C)</label>
            </div>

            <div style={{ marginTop: '1rem' }}>
              <strong style={{ display: 'block', marginBottom: '0.5rem' }}>Batches:</strong>
              {division.batches.map((batch, batchIndex) => (
                <div key={batchIndex} className="input-container" style={{ marginBottom: '0.5rem' }}>
                  <input
                    className="input"
                    placeholder=" "
                    value={batch}
                    onChange={e => handleBatchChange(divIndex, batchIndex, e.target.value)}
                  />
                  <label>{`Batch ${batchIndex + 1}`}</label>
                </div>
              ))}
              <button
                className="addButton"
                type="button"
                onClick={() => addBatchToDivision(divIndex)}
                style={{ marginTop: '0.5rem' }}
              >
                ➕ Add Batch
              </button>
            </div>
          </div>
        ))}
        <button className="button" type="button" onClick={addDivision} style={{ marginTop: '1rem' }}>
          ➕ Add Division
        </button>
      </div>

      {/* Faculty Management Section */}
      <div className="section">
        <h3 className="sectionTitle">👩‍🏫 Faculty Management</h3>
        {formData.faculty.map((faculty, index) => (
          <div key={index} className="card">
            <div className="grid">
              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={faculty.abbr}
                  onChange={e => handleFacultyChange(index, 'abbr', e.target.value)}
                />
                <label>Faculty Abbreviation</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={faculty.name}
                  onChange={e => handleFacultyChange(index, 'name', e.target.value)}
                />
                <label>Full Name</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  type="number"
                  placeholder=" "
                  value={faculty.max_per_day}
                  onChange={e => handleFacultyChange(index, 'max_per_day', parseInt(e.target.value) || 0)}
                />
                <label>Max per day</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  type="number"
                  placeholder=" "
                  value={faculty.max_per_week}
                  onChange={e => handleFacultyChange(index, 'max_per_week', parseInt(e.target.value) || 0)}
                />
                <label>Max per week</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={faculty.availability.join(',')}
                  onChange={e => handleFacultyChange(index, 'availability', e.target.value)}
                />
                <label>Availability (0-4, comma separated)</label>
              </div>
            </div>
          </div>
        ))}
        <button className="button" type="button" onClick={addFaculty} style={{ marginTop: '1rem' }}>
          ➕ Add Faculty
        </button>
      </div>

      {/* Subject Configuration Section */}
      <div className="section">
        <h3 className="sectionTitle">📘 Subject Configuration</h3>
        {formData.subjects.map((subject, index) => (
          <div key={index} className="subjectCard">
            <div className="grid">
              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={subject.code}
                  onChange={e => handleSubjectChange(index, 'code', e.target.value)}
                />
                <label>Subject Code</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={subject.name}
                  onChange={e => handleSubjectChange(index, 'name', e.target.value)}
                />
                <label>Subject Name</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={(subject.faculty || []).join(';')}
                  onChange={e => handleSubjectChange(index, 'faculty', e.target.value.split(';'))}
                />
                <label>Faculty (semicolon separated)</label>
              </div>

              <div className="input-container">
                <select
                  className="input"
                  value={subject.type}
                  onChange={e => handleSubjectChange(index, 'type', e.target.value)}
                >
                  <option value="Theory">Theory</option>
                  <option value="Lab">Lab</option>
                </select>
                <label>Subject Type</label>
              </div>

              <div className="checkboxLabel">
                <input
                  type="checkbox"
                  checked={subject.is_mentor || false}
                  onChange={e => handleSubjectChange(index, 'is_mentor', e.target.checked)}
                  id={`mentor-${index}`}
                />
                <label htmlFor={`mentor-${index}`}>Mentor Subject</label>
              </div>

              <div className="input-container">
                <select
                  className="input"
                  value={subject.room_type}
                  onChange={e => handleSubjectChange(index, 'room_type', e.target.value)}
                >
                  <option value="Theory">Theory Room</option>
                  <option value="Lab">Lab Room</option>
                </select>
                <label>Room Type</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  type="number"
                  placeholder=" "
                  value={subject.duration}
                  onChange={e => handleSubjectChange(index, 'duration', parseInt(e.target.value) || 50)}
                />
                <label>Duration (minutes)</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  type="number"
                  placeholder=" "
                  value={subject.min_per_week}
                  onChange={e => handleSubjectChange(index, 'min_per_week', parseInt(e.target.value) || 1)}
                />
                <label>Min per week</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  type="number"
                  placeholder=" "
                  value={subject.max_per_week}
                  onChange={e => handleSubjectChange(index, 'max_per_week', parseInt(e.target.value) || 5)}
                />
                <label>Max per week</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={subject.required_room}
                  onChange={e => handleSubjectChange(index, 'required_room', e.target.value)}
                />
                <label>Required Room (optional)</label>
              </div>
            </div>

            {subject.type === 'Lab' && (
              <div className="batchSection">
                <h4>Lab Batches</h4>
                {(subject.batches || []).map((batch, batchIndex) => (
                  <div key={batchIndex} className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                    <div className="input-container">
                      <input
                        className="input"
                        placeholder=" "
                        value={batch.name || ''}
                        onChange={e => handleLabBatchChange(index, batchIndex, 'name', e.target.value)}
                      />
                      <label>Batch Name</label>
                    </div>

                    <div className="input-container">
                      <input
                        className="input"
                        placeholder=" "
                        value={batch.faculty || ''}
                        onChange={e => handleLabBatchChange(index, batchIndex, 'faculty', e.target.value)}
                      />
                      <label>Faculty for this batch</label>
                    </div>

                    <div className="input-container">
                      <input
                        className="input"
                        placeholder=" "
                        value={batch.room || ''}
                        onChange={e => handleLabBatchChange(index, batchIndex, 'room', e.target.value)}
                      />
                      <label>Room for this batch</label>
                    </div>
                  </div>
                ))}
                <button
                  className="addButton"
                  type="button"
                  onClick={() => addBatchToSubject(index)}
                  style={{ marginTop: '1rem' }}
                >
                  ➕ Add Lab Batch
                </button>
              </div>
            )}
          </div>
        ))}
        <button className="button" type="button" onClick={addSubject} style={{ marginTop: '1rem' }}>
          ➕ Add Subject
        </button>
      </div>

      {/* Room Management Section */}
      <div className="section">
        <h3 className="sectionTitle">🏢 Room Management</h3>
        {formData.rooms.map((room, index) => (
          <div key={index} className="card">
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={room.name}
                  onChange={e => handleRoomChange(index, 'name', e.target.value)}
                />
                <label>Room Name/Number</label>
              </div>

              <div className="input-container">
                <select
                  className="input"
                  value={room.type}
                  onChange={e => handleRoomChange(index, 'type', e.target.value)}
                >
                  <option value="Theory">Theory Room</option>
                  <option value="Lab">Lab Room</option>
                </select>
                <label>Room Type</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  type="number"
                  placeholder=" "
                  value={room.capacity}
                  onChange={e => handleRoomChange(index, 'capacity', e.target.value)}
                />
                <label>Capacity</label>
              </div>
            </div>
          </div>
        ))}
        <button className="button" type="button" onClick={addRoom} style={{ marginTop: '1rem' }}>
          ➕ Add Room
        </button>
      </div>

      {/* Mentor Batches Section */}
      <div className="section">
        <h3 className="sectionTitle">🧑‍🏫 Mentor Batches</h3>
        {mentorBatches.map((batch, index) => (
          <div key={index} className="card">
            <div className="grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={batch.division}
                  onChange={e => handleMentorBatchChange(index, 'division', e.target.value)}
                />
                <label>Division</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={batch.batch}
                  onChange={e => handleMentorBatchChange(index, 'batch', e.target.value)}
                />
                <label>Batch</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={batch.mentor}
                  onChange={e => handleMentorBatchChange(index, 'mentor', e.target.value)}
                />
                <label>Mentor</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={batch.roll_range?.[0] || ''}
                  onChange={e => handleMentorBatchChange(index, 'roll_range', { index: 0, val: e.target.value })}
                />
                <label>Roll From</label>
              </div>

              <div className="input-container">
                <input
                  className="input"
                  placeholder=" "
                  value={batch.roll_range?.[1] || ''}
                  onChange={e => handleMentorBatchChange(index, 'roll_range', { index: 1, val: e.target.value })}
                />
                <label>Roll To</label>
              </div>
            </div>
            <button
              className="button"
              type="button"
              onClick={() => removeMentorBatch(index)}
              style={{
                marginTop: '1rem',
                background: 'rgba(232, 67, 147, 0.3)',
                border: '1px solid rgba(232, 67, 147, 0.5)'
              }}
            >
              ❌ Remove
            </button>
          </div>
        ))}
        <button className="button" type="button" onClick={addMentorBatch} style={{ marginTop: '1rem' }}>
          ➕ Add Mentor Batch
        </button>
      </div>

      {/* Submit Button */}
      <div className="section" style={{ textAlign: 'center' }}>
        <button
          className="button"
          type="submit"
          disabled={loading}
          onClick={handleSubmit}
          style={{
            padding: '1rem 2rem',
            fontSize: '1.1rem',
            background: loading ? '#555' : 'var(--gradient-primary)',
            boxShadow: loading ? 'none' : '0 4px 20px rgba(108, 92, 231, 0.3)'
          }}
        >
          {loading ? (
            <>
              <span className="spinner"></span> Generating...
            </>
          ) : (
            <>
              🚀 Generate Timetable
            </>
          )}
        </button>
      </div>

      {/* Generated Timetables Section */}
      {generatedTimetable && (
        <div className="section">
          <h3>✅ Generated Timetables</h3>

          <div className="section" style={{ marginBottom: '2rem' }}>
            <h4>📄 Complete Timetable Downloads</h4>
            <div className="utility-buttons">
              <button className="downloadButton" onClick={downloadPDF} type="button">
                📄 Download Complete PDF
              </button>
              <button className="downloadButton" onClick={downloadExcel} type="button">
                📊 Download Complete Excel
              </button>
            </div>
          </div>

          {/* Division Tabs */}
          <div className="division-tabs">
            {formData.divisions.map((div, i) => (
              <button
                key={i}
                className={`tab-button ${selectedDivision === div.name ? 'active' : ''}`}
                onClick={() => setSelectedDivision(div.name)}
              >
                {div.name} Division
              </button>
            ))}
          </div>

          {/* Division Content */}
          {selectedDivision && (
            <div className="division-content">
              <h4>📚 {selectedDivision} Division</h4>

              <div className="download-buttons">
                <button className="downloadButton" onClick={() => exportDivisionToPDF(selectedDivision)}>
                  📄 Export Division PDF
                </button>
                <button className="downloadButton" onClick={() => exportDivisionToExcel(selectedDivision)}>
                  📊 Export Division Excel
                </button>
              </div>

              {/* Batches Section */}
              <div className="batches-section">
                <h5>📘 Batches</h5>
                <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '1rem' }}>
                  {formData.divisions
                    .find((div) => div.name === selectedDivision)
                    ?.batches.map((batch, j) => (
                      <div key={j} className="batch-card">
                        <p style={{ marginBottom: '0.5rem', fontWeight: '600' }}>Batch: {batch}</p>
                        <button
                          className="downloadButton"
                          onClick={() => exportBatchToPDF(batch)}
                          style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}
                        >
                          📄 Export Batch PDF
                        </button>
                      </div>
                    ))}
                </div>
              </div>

              {/* Timetable Preview */}
              <div className="timetable-preview">
                <h5>📅 Timetable Preview</h5>
                {Object.keys(generatedTimetable[selectedDivision]?.batches || {}).map((batch) => {
                  const batchData = generatedTimetable[selectedDivision].batches[batch];
                  if (!batchData) return null;

                  return (
                    <div key={batch} className="batch-timetable" style={{ marginBottom: '2rem' }}>
                      <h6 style={{
                        color: 'var(--accent-tertiary)',
                        marginBottom: '1rem',
                        fontSize: '1.1rem',
                        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                        paddingBottom: '0.5rem'
                      }}>
                        Batch: {batch}
                      </h6>

                      <div style={{ overflowX: 'auto' }}>
                        <table style={{
                          borderCollapse: 'collapse',
                          width: '100%',
                          backgroundColor: 'rgba(20, 20, 40, 0.6)',
                          color: '#eaeaea',
                          marginBottom: '1rem',
                          minWidth: '800px',
                          boxShadow: '0 4px 6px rgba(0, 0, 0, 0.2)',
                          borderRadius: '8px',
                          overflow: 'hidden'
                        }}>
                          <thead>
                            <tr style={{ background: 'linear-gradient(135deg, #2980b9, #3498db)' }}>
                              <th style={{
                                border: '1px solid rgba(255, 255, 255, 0.1)',
                                padding: '12px 8px',
                                textAlign: 'center',
                                fontWeight: '600',
                                fontSize: '0.9rem',
                                color: '#fff',
                                minWidth: '100px'
                              }}>
                                Day/Time
                              </th>
                              {TIME_SLOTS.map((timeSlot, i) => (
                                <th
                                  key={i}
                                  style={{
                                    border: '1px solid rgba(255, 255, 255, 0.1)',
                                    padding: '12px 8px',
                                    textAlign: 'center',
                                    fontWeight: '600',
                                    fontSize: '0.85rem',
                                    color: '#fff',
                                    minWidth: '110px',
                                    backgroundColor: timeSlot === '01:00-01:40' ? '#e67e22' : 'transparent'
                                  }}
                                >
                                  {timeSlot}
                                </th>
                              ))}
                            </tr>
                          </thead>

                          <tbody>
                            {DAY_NAMES.map((dayName, r) => {
                              const daySlots = batchData[dayName] || [];
                              return (
                                <tr
                                  key={r}
                                  style={{
                                    backgroundColor: r % 2 === 0 ? 'rgba(44, 62, 80, 0.3)' : 'rgba(52, 73, 94, 0.3)',
                                    transition: 'background-color 0.2s ease'
                                  }}
                                >
                                  <td style={{
                                    border: '1px solid rgba(255, 255, 255, 0.1)',
                                    padding: '12px 8px',
                                    textAlign: 'center',
                                    fontWeight: '600',
                                    color: '#fff',
                                    fontSize: '0.9rem'
                                  }}>
                                    {dayName}
                                  </td>

                                  {TIME_SLOTS.map((timeSlot, c) => {
                                    const cellContent = daySlots[c] || '-';
                                    const isLunchBreak = timeSlot === '01:00-01:40';
                                    const isEmpty = cellContent === '-' || cellContent === '';

                                    return (
                                      <td
                                        key={c}
                                        style={{
                                          border: '1px solid rgba(255, 255, 255, 0.1)',
                                          padding: '8px 6px',
                                          textAlign: 'center',
                                          fontSize: '0.85rem',
                                          lineHeight: '1.3',
                                          backgroundColor: isLunchBreak
                                            ? 'rgba(243, 156, 18, 0.3)'
                                            : isEmpty
                                              ? 'rgba(127, 140, 141, 0.3)'
                                              : 'rgba(39, 174, 96, 0.3)',
                                          color: isLunchBreak || isEmpty ? '#2c3e50' : '#fff',
                                          fontWeight: isEmpty ? 'normal' : '500',
                                          minHeight: '50px',
                                          verticalAlign: 'middle'
                                        }}
                                      >
                                        <div style={{
                                          whiteSpace: 'pre-line',
                                          wordBreak: 'break-word',
                                          padding: '0.3rem'
                                        }}>
                                          {cellContent === 'LUNCH\nBREAK' ? '🍽️ LUNCH BREAK' : cellContent}
                                        </div>
                                      </td>
                                    );
                                  })}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mentor Batches Table */}
              <div className="mentor-batches" style={{ marginTop: '2rem' }}>
                <h5>🧑‍🏫 Mentor Batches</h5>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    marginTop: '1rem',
                    backgroundColor: 'rgba(20, 20, 40, 0.6)',
                    borderRadius: '8px',
                    overflow: 'hidden'
                  }}>
                    <thead>
                      <tr style={{ background: 'linear-gradient(135deg, #2980b9, #3498db)' }}>
                        <th style={{
                          border: '1px solid rgba(255, 255, 255, 0.1)',
                          padding: '12px 8px',
                          textAlign: 'center',
                          fontWeight: '600',
                          color: '#fff'
                        }}>
                          Batch
                        </th>
                        <th style={{
                          border: '1px solid rgba(255, 255, 255, 0.1)',
                          padding: '12px 8px',
                          textAlign: 'center',
                          fontWeight: '600',
                          color: '#fff'
                        }}>
                          Mentor
                        </th>
                        <th style={{
                          border: '1px solid rgba(255, 255, 255, 0.1)',
                          padding: '12px 8px',
                          textAlign: 'center',
                          fontWeight: '600',
                          color: '#fff'
                        }}>
                          Roll Range
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {mentorBatches
                        .filter((mb) => mb.division === selectedDivision)
                        .map((mb, i) => (
                          <tr
                            key={i}
                            style={{
                              backgroundColor: i % 2 === 0
                                ? 'rgba(44, 62, 80, 0.3)'
                                : 'rgba(52, 73, 94, 0.3)'
                            }}
                          >
                            <td style={{
                              border: '1px solid rgba(255, 255, 255, 0.1)',
                              padding: '12px 8px',
                              textAlign: 'center'
                            }}>
                              {mb.batch}
                            </td>
                            <td style={{
                              border: '1px solid rgba(255, 255, 255, 0.1)',
                              padding: '12px 8px',
                              textAlign: 'center'
                            }}>
                              {mb.mentor}
                            </td>
                            <td style={{
                              border: '1px solid rgba(255, 255, 255, 0.1)',
                              padding: '12px 8px',
                              textAlign: 'center'
                            }}>
                              {mb.roll_range?.join(' - ') || 'N/A'}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
