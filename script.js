const form = document.getElementById('entryForm');
const nameInput = document.getElementById('name');
const rollInput = document.getElementById('roll');
const uptacInput = document.getElementById('uptac');
const emailInput = document.getElementById('email');
const userTableBody = document.querySelector('#userTable tbody');
const statusText = document.getElementById('status');
const downloadPdfButton = document.getElementById('downloadPdf');
const clearDatabaseButton = document.getElementById('clearDatabase');

const isLocalFile = window.location.protocol === 'file:';
const API_BASE = isLocalFile ? null : '/api';
const STORAGE_KEY = 'utpacUserDatabase';

function getLocalUsers() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveLocalUsers(users) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
}

async function getUsers() {
  if (isLocalFile) {
    return getLocalUsers();
  }
  const res = await fetch(`${API_BASE}/users`);
  if (!res.ok) throw new Error('Failed to get user list');
  return res.json();
}

async function addUser(payload) {
  if (isLocalFile) {
    const users = getLocalUsers();
    const newUser = {
      id: Date.now().toString(),
      ...payload,
      createdAt: new Date().toISOString(),
    };
    users.push(newUser);
    saveLocalUsers(users);
    return newUser;
  }

  const res = await fetch(`${API_BASE}/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Unable to add user');
  }
  return res.json();
}

async function clearUsers() {
  if (isLocalFile) {
    saveLocalUsers([]);
    return { success: true };
  }

  const res = await fetch(`${API_BASE}/users`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to clear users');
  return res.json();
}

function appendStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.className = `status ${isError ? 'error' : 'success'}`;
}

function escapeHtml(value) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(value));
  return div.innerHTML;
}

async function renderTable() {
  try {
    const users = await getUsers();
    userTableBody.innerHTML = '';

    if (!users.length) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="6" style="text-align: center; color: #64748b;">No records yet.</td>';
      userTableBody.appendChild(tr);
      return;
    }

    users.forEach((user, index) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${index + 1}</td>
        <td>${escapeHtml(user.name)}</td>
        <td>${escapeHtml(user.roll)}</td>
        <td>${escapeHtml(user.uptac)}</td>
        <td>${escapeHtml(user.email || 'N/A')}</td>
        <td>${new Date(user.createdAt).toLocaleString()}</td>
      `;
      userTableBody.appendChild(tr);
    });
  } catch (error) {
    appendStatus(error.message, true);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const name = nameInput.value.trim();
  const roll = rollInput.value.trim();
  const uptac = uptacInput.value.trim();
  const email = emailInput.value.trim();

  if (!name || !roll || !uptac) {
    appendStatus('Please complete all required fields.', true);
    return;
  }

  try {
    await addUser({ name, roll, uptac, email });
    form.reset();
    appendStatus('Candidate saved successfully.');
    await renderTable();
  } catch (error) {
    appendStatus(error.message, true);
  }
});

downloadPdfButton.addEventListener('click', async () => {
  if (isLocalFile) {
    const users = getLocalUsers();
    if (!users.length) {
      appendStatus('No records to export.', true);
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });

    // Header
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('UTPAC Candidate Database', 40, 50);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 40, 70);
    doc.text(`Total Records: ${users.length}`, 40, 85);

    // Table header
    let y = 120;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('No', 40, y);
    doc.text('Name', 70, y);
    doc.text('Roll', 220, y);
    doc.text('UTPAC', 300, y);
    doc.text('Email', 380, y);
    doc.text('Created', 480, y);
    y += 15;

    // Table rows
    doc.setFont('helvetica', 'normal');
    users.forEach((u, index) => {
      if (y > 750) {
        doc.addPage();
        y = 40;
      }
      doc.text(String(index + 1), 40, y);
      doc.text(u.name, 70, y, { maxWidth: 130 });
      doc.text(u.roll, 220, y);
      doc.text(u.uptac, 300, y);
      doc.text(u.email || 'N/A', 380, y, { maxWidth: 80 });
      doc.text(new Date(u.createdAt).toLocaleDateString(), 480, y);
      y += 15;
    });

    doc.save('utpac_candidates.pdf');
    appendStatus('PDF exported successfully.');
    return;
  }

  window.open(`${API_BASE}/users/pdf`, '_blank');
});

clearDatabaseButton.addEventListener('click', async () => {
  if (!confirm('Are you sure you want to clear all saved candidates?')) return;
  try {
    await clearUsers();
    await renderTable();
    appendStatus('Database cleared.');
  } catch (error) {
    appendStatus(error.message, true);
  }
});

renderTable();
