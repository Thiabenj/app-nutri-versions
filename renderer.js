const { ipcRenderer } = require('electron');
const { createClient } = require('@supabase/supabase-js');

// --- 1. CONFIGURACIÓN SUPABASE ---
// IMPORTANTE: Asegúrate de que Email Provider esté habilitado en Supabase
const SUPABASE_URL = 'https://xskbczfujlhfvubfachy.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inhza2JjemZ1amxoZnZ1YmZhY2h5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ1NzkwNjcsImV4cCI6MjA4MDE1NTA2N30.78UEfyYWZZRv0lUNrJrCo05_tXkJX2qREjzTi1sJjXQ';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// --- 2. CONTROL DE VENTANA ---
document.getElementById('min-btn')?.addEventListener('click', () => ipcRenderer.send('minimize-window'));
document.getElementById('max-btn')?.addEventListener('click', () => ipcRenderer.send('maximize-window'));
document.getElementById('close-btn')?.addEventListener('click', () => ipcRenderer.send('close-window'));
document.getElementById('min-btn-login')?.addEventListener('click', () => ipcRenderer.send('minimize-window'));
document.getElementById('close-btn-login')?.addEventListener('click', () => ipcRenderer.send('close-window'));

// --- 3. GESTIÓN DE AUTENTICACIÓN ---
const appAuth = {
    init: async function () {
        // Verificar si ya hay una sesión guardada
        const { data: { session } } = await supabase.auth.getSession();
        console.log('Sesión inicial:', session);
        this.handleSession(session);

        // Escuchar cambios (login/logout)
        supabase.auth.onAuthStateChange((event, session) => {
            console.log('Cambio de estado de auth:', event, session);
            this.handleSession(session);
        });
    },

    handleSession: function (session) {
        console.log('Manejando sesión:', session);
        if (session && session.user) {
            // Usuario conectado: Mostrar App, Ocultar Login
            document.getElementById('auth-email').value = '';
            document.getElementById('auth-password').value = '';
            document.getElementById('auth-error').classList.add('hidden');
            document.getElementById('login-screen').classList.add('hidden');
            document.getElementById('main-app').classList.remove('hidden');
            document.getElementById('user-display').innerText = session.user.email;
            app.init(session.user.id);
        } else {
            // Usuario desconectado: Mostrar Login
            document.getElementById('login-screen').classList.remove('hidden');
            document.getElementById('main-app').classList.add('hidden');
            app.patients = []; // Limpiar datos de memoria por seguridad
        }
    },

    login: async function () {
        const email = document.getElementById('auth-email').value;
        const password = document.getElementById('auth-password').value;
        const err = document.getElementById('auth-error');

        if (!email || !password) {
            err.innerText = "Por favor completa todos los campos.";
            err.classList.remove('hidden');
            return;
        }

        err.classList.add('hidden');

        // Mostrar loading
        document.getElementById('loading-screen').classList.remove('hidden');

        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email: email.trim().toLowerCase(),
                password: password
            });

            if (error) {
                console.error('Error de login:', error);
                err.innerText = this.getAuthErrorMessage(error);
                err.classList.remove('hidden');
            } else {
                console.log('Login exitoso:', data);
                // La sesión se manejará automáticamente en handleSession
            }
        } catch (error) {
            console.error('Error inesperado en login:', error);
            err.innerText = "Error de conexión. Verifica tu internet.";
            err.classList.remove('hidden');
        } finally {
            document.getElementById('loading-screen').classList.add('hidden');
        }
    },

    register: async function () {
        const email = document.getElementById('auth-email').value;
        const password = document.getElementById('auth-password').value;
        const err = document.getElementById('auth-error');

        if (!email || !password) {
            err.innerText = "Por favor completa todos los campos.";
            err.classList.remove('hidden');
            return;
        }

        if (password.length < 6) {
            err.innerText = "La contraseña debe tener al menos 6 caracteres.";
            err.classList.remove('hidden');
            return;
        }

        err.classList.add('hidden');

        // Mostrar loading
        document.getElementById('loading-screen').classList.remove('hidden');

        try {
            const { data, error } = await supabase.auth.signUp({
                email: email.trim().toLowerCase(),
                password: password,
                options: {
                    emailRedirectTo: 'http://localhost:3000/', // Para desarrollo
                    data: {
                        full_name: email.split('@')[0],
                        app_version: '1.0.0'
                    }
                }
            });

            if (error) {
                console.error('Error de registro:', error);
                err.innerText = this.getAuthErrorMessage(error);
                err.classList.remove('hidden');
            } else {
                console.log('Registro exitoso:', data);

                if (data.user && data.user.identities && data.user.identities.length === 0) {
                    err.innerText = "Este usuario ya está registrado. Por favor inicia sesión.";
                    err.classList.remove('hidden');
                } else {
                    // Mostrar mensaje amigable según configuración de email
                    const needsEmailConfirmation = data.user && !data.session;
                    if (needsEmailConfirmation) {
                        alert("¡Cuenta creada exitosamente!\n\nPor favor verifica tu correo electrónico haciendo clic en el enlace que te enviamos.\n\nSi no ves el email, revisa tu carpeta de spam.");
                    } else {
                        alert("¡Cuenta creada exitosamente! Ahora puedes iniciar sesión.");
                    }
                }
            }
        } catch (error) {
            console.error('Error inesperado en registro:', error);
            err.innerText = "Error de conexión. Verifica tu internet.";
            err.classList.remove('hidden');
        } finally {
            document.getElementById('loading-screen').classList.add('hidden');
        }
    },

    getAuthErrorMessage: function (error) {
        switch (error.message) {
            case 'Invalid login credentials':
                return "Email o contraseña incorrectos.";
            case 'Email not confirmed':
                return "Por favor confirma tu email antes de iniciar sesión.";
            case 'User already registered':
                return "Este email ya está registrado.";
            case 'Password should be at least 6 characters':
                return "La contraseña debe tener al menos 6 caracteres.";
            case 'Invalid email':
                return "Por favor ingresa un email válido.";
            default:
                return `Error: ${error.message}`;
        }
    },

    logout: async function () {
        try {
            const { error } = await supabase.auth.signOut();
            if (error) {
                console.error('Error al cerrar sesión:', error);
                app.showToast("Error al cerrar sesión");
            }
        } catch (error) {
            console.error('Error inesperado en logout:', error);
        }
    },

    resetPassword: async function () {
        const email = document.getElementById('auth-email').value;
        if (!email) {
            alert("Por favor ingresa tu email para recuperar la contraseña.");
            return;
        }

        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: 'http://localhost:3000/reset-password',
        });

        if (error) {
            alert("Error: " + error.message);
        } else {
            alert("¡Email de recuperación enviado! Revisa tu bandeja de entrada.");
        }
    }

};

// --- 4. APLICACIÓN PRINCIPAL ---
const app = {
    userId: null,
    currentPatientId: null,
    patients: [],
    chartInstances: { weight: null, fat: null },

    init: function (uid) {
        this.userId = uid;
        this.loadPatientsFromCloud();
        this.updateDate();
        this.setupListeners();
        this.injectHistoryUI();
        this.fixNumberInputs();
        this.setupAutoExpand();
        this.setupAutoCapitalize();
    },

    // --- BASE DE DATOS (CLOUD) ---
    loadPatientsFromCloud: async function () {
        document.getElementById('loading-screen').classList.remove('hidden');
        const { data, error } = await supabase
            .from('patients')
            .select('data')
            .eq('user_id', this.userId);

        if (error) {
            console.error("Error cargando:", error);
            // No mostramos alerta intrusiva, solo log
        } else {
            this.patients = data.map(row => row.data);
        }
        document.getElementById('loading-screen').classList.add('hidden');
    },

    savePatientToCloud: async function (patient) {
        if (!this.userId) return;
        const { error } = await supabase
            .from('patients')
            .upsert({
                id: String(patient.id),
                user_id: this.userId,
                data: patient
            });

        if (error) {
            console.error("Error guardando:", error);
            app.showToast("Error al sincronizar con la nube.");
        }
    },

    deletePatientFromCloud: async function (patientId) {
        if (!this.userId) return;
        await supabase.from('patients').delete().eq('id', String(patientId));
    },

    // --- GUARDAR DATOS ---
    saveData: async function () {
        const name = document.getElementById('hc-nombre').value;
        if (!name) { this.showToast("⚠️ Falta nombre del paciente"); return; }

        let patient;
        if (this.currentPatientId) {
            patient = this.patients.find(p => p.id === this.currentPatientId);
        } else {
            const newId = String(Date.now());
            patient = { id: newId, name: name, history: [] };
            this.patients.push(patient);
            this.currentPatientId = patient.id;
        }

        // Recopilar datos del DOM
        patient.name = name;
        patient.dni = document.getElementById('hc-dni').value;
        patient.age = document.getElementById('hc-edad').value;
        patient.gender = document.getElementById('hc-genero').value;
        patient.localidad = document.getElementById('hc-localidad').value;
        patient.hc_peso = document.getElementById('hc-peso').value;
        patient.hc_talla = document.getElementById('hc-talla').value;
        patient.motivo = document.getElementById('hc-motivo').value;
        patient.objetivos = document.getElementById('hc-objetivos').value;

        patient.actividad = document.getElementById('hc-actividad').value;
        patient.actividad_desc = document.getElementById('hc-actividad-desc').value;

        patient.enfermedades = document.getElementById('hc-enfermedades').value;
        patient.medicacion = document.getElementById('hc-medicacion').value;
        patient.familiares = document.getElementById('hc-familiares').value;
        patient.alergias = document.getElementById('hc-alergias').value;
        patient.sintomas = document.getElementById('hc-sintomas').value;
        patient.observaciones = document.getElementById('hc-observaciones').value;
        patient.recordatorio = document.getElementById('hc-recordatorio').value;

        // Historial Antro
        let currentWeight = parseFloat(document.getElementById('peso').value);
        let currentTalla = parseFloat(document.getElementById('talla').value);
        if (isNaN(currentWeight)) currentWeight = parseFloat(patient.hc_peso);
        if (isNaN(currentTalla)) currentTalla = parseFloat(patient.hc_talla);
        const fatText = document.getElementById('result-fat').innerText;
        const currentFat = parseFloat(fatText.replace('%', ''));

        if (currentWeight) {
            const today = new Date().toISOString().split('T')[0];
            if (!patient.history) patient.history = [];
            const idx = patient.history.findIndex(h => h.date === today);

            const entry = {
                date: today,
                weight: currentWeight,
                talla: currentTalla || 0,
                fat: !isNaN(currentFat) ? currentFat : 0,
                cintura: parseFloat(document.getElementById('c-cintura').value) || 0,
                cadera: parseFloat(document.getElementById('c-cadera').value) || 0,
                pliegues: {
                    triceps: parseFloat(document.getElementById('p-triceps').value) || 0,
                    sub: parseFloat(document.getElementById('p-subescapular').value) || 0,
                    biceps: parseFloat(document.getElementById('p-biceps').value) || 0,
                    supra: parseFloat(document.getElementById('p-suprailiaco').value) || 0
                }
            };
            if (idx >= 0) patient.history[idx] = entry;
            else patient.history.push(entry);
        }

        // Guardar en nube
        await this.savePatientToCloud(patient);

        this.showToast("✅ Datos guardados en la nube");
        this.updateChartsData();
        this.updatePanelKPIs();
        this.renderHistoryTable();
    },

    // --- (RESTO DE FUNCIONES UI SIN CAMBIOS) ---
    // Incluyo las esenciales para que funcione al copiar y pegar:

    updateDate: function () { document.getElementById('date-display').innerText = new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }); },

    setupListeners: function () {
        const form = document.getElementById('antro-form');
        if (form) form.addEventListener('input', () => this.calculateMetrics());
        const hcPeso = document.getElementById('hc-peso'), antroPeso = document.getElementById('peso');
        if (hcPeso && antroPeso) {
            hcPeso.addEventListener('input', () => { antroPeso.value = hcPeso.value; this.calculateMetrics() });
            antroPeso.addEventListener('input', () => { hcPeso.value = antroPeso.value });
        }
    },

    injectHistoryUI: function () { /* ... Código del historial ... */
        const panelSection = document.getElementById('panel');
        if (!panelSection) return;
        if (!document.getElementById('btn-add-history')) {
            const title = panelSection.querySelector('.section-title');
            const btnDiv = document.createElement('div');
            btnDiv.style.marginBottom = '20px';
            btnDiv.innerHTML = `<button id="btn-add-history" class="btn-primary" style="width:auto;float:right;background-color:#6366f1;" onclick="app.openHistoryModal()"><i class="fa-solid fa-calendar-plus"></i> Cargar Fecha Pasada</button><div style="clear:both;"></div>`;
            if (title) title.insertAdjacentElement('afterend', btnDiv);
        }
        if (!document.getElementById('history-table-container')) {
            const container = document.createElement('div');
            container.id = 'history-table-container';
            container.className = 'card';
            container.style.marginTop = '24px';
            container.innerHTML = `<div class="card-title">Historial de Registros</div><div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:14px;text-align:left;"><thead><tr style="border-bottom:2px solid var(--border-color);color:var(--text-muted);text-transform:uppercase;font-size:12px;"><th style="padding:12px;">Fecha</th><th style="padding:12px;">Peso (kg)</th><th style="padding:12px;">Talla (cm)</th><th style="padding:12px;">% Grasa</th><th style="padding:12px;text-align:right;">Acciones</th></tr></thead><tbody id="history-table-body"></tbody></table></div>`;
            panelSection.appendChild(container);
        }
    },

    // Función para manejar actualizaciones
    checkForUpdates: function () { ipcRenderer.send('check-for-update'); app.showToast("Buscando actualizaciones..."); },
    restartApp: function () { ipcRenderer.send('restart_app'); },

    // Helpers UI
    fixNumberInputs: function () { document.querySelectorAll('input[type="number"]').forEach(i => { i.setAttribute('step', 'any'); i.addEventListener('wheel', e => e.preventDefault()); }); },
    setupAutoExpand: function () { document.querySelectorAll('textarea.auto-expand').forEach(tx => { tx.addEventListener('input', function () { this.style.height = 'auto'; this.style.height = (this.scrollHeight) + 'px'; }); }); },

    setupAutoCapitalize: function () {
        document.querySelectorAll('.form-control').forEach(f => {
            if (f.type === 'password' || f.type === 'email') return;
            f.addEventListener('blur', function () {
                if (!this.value) return;
                if (this.id === 'hc-nombre') this.value = this.value.replace(/\b\w/g, c => c.toUpperCase());
                else if ((this.tagName === 'INPUT' && this.type === 'text') || this.tagName === 'TEXTAREA') this.value = this.value.charAt(0).toUpperCase() + this.value.slice(1);
            });
        });
    },

    // Navegación
    switchTab: function (tabId) {
        document.querySelectorAll('.content-section').forEach(el => { el.style.display = 'none'; el.classList.add('hidden'); });
        document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
        const section = document.getElementById(tabId);
        const btn = document.getElementById('nav-' + tabId);
        if (section) { section.style.display = 'block'; section.classList.remove('hidden'); }
        if (btn) btn.classList.add('active');
        if (tabId === 'panel') { this.updatePanelKPIs(); this.renderHistoryTable(); setTimeout(() => this.updateChartsData(), 50); }
    },

    // Gestión Pacientes
    openPatientModal: function () { document.getElementById('patient-modal').classList.add('open'); this.renderPatientList(); document.getElementById('patient-search').value = ''; document.getElementById('patient-search').focus(); },
    closePatientModal: function () { document.getElementById('patient-modal').classList.remove('open'); },
    renderPatientList: function (filterText = '') {
        const container = document.getElementById('patient-list-container');
        if (!container) return; container.innerHTML = '';
        const search = filterText ? filterText.toLowerCase() : '';
        const filtered = this.patients.filter(p => (p.name.toLowerCase().includes(search) || (p.dni && p.dni.includes(search))));
        if (filtered.length === 0) { container.innerHTML = '<div style="padding:15px;text-align:center;color:var(--text-muted);">No se encontraron pacientes.</div>'; return; }
        filtered.forEach(p => {
            const div = document.createElement('div');
            div.className = 'patient-item';
            let genderText = p.gender === 'male' ? 'Hombre' : (p.gender === 'female' ? 'Mujer' : 'Otro');
            div.innerHTML = `<div class="p-info"><div class="p-avatar">${p.name.charAt(0)}</div><div><div class="p-name">${p.name} <span style="font-size:11px;color:var(--text-muted);font-weight:normal;">(DNI: ${p.dni || 'S/D'})</span></div><div class="p-details">${p.age} años • ${genderText}</div></div></div><div><button class="action-btn btn-select" onclick="app.selectPatient(${p.id})">Seleccionar</button><button class="action-btn btn-delete" onclick="app.deletePatient(${p.id})"><i class="fa-solid fa-trash"></i></button></div>`;
            container.appendChild(div);
        });
    },
    filterPatients: function () { this.renderPatientList(document.getElementById('patient-search').value); },

    selectPatient: function (id) {
        this.currentPatientId = id;
        const p = this.patients.find(x => x.id === id);
        if (!p) return;
        document.getElementById('current-patient-name').innerText = p.name;
        // Cargar campos
        document.getElementById('hc-nombre').value = p.name;
        document.getElementById('hc-dni').value = p.dni || '';
        document.getElementById('hc-edad').value = p.age || '';
        document.getElementById('hc-genero').value = p.gender || 'male';
        document.getElementById('hc-localidad').value = p.localidad || '';
        document.getElementById('hc-peso').value = p.hc_peso || '';
        document.getElementById('hc-talla').value = p.hc_talla || '';
        document.getElementById('hc-motivo').value = p.motivo || '';
        document.getElementById('hc-enfermedades').value = p.enfermedades || '';
        document.getElementById('hc-medicacion').value = p.medicacion || '';
        document.getElementById('hc-familiares').value = p.familiares || '';
        document.getElementById('hc-alergias').value = p.alergias || '';
        document.getElementById('hc-sintomas').value = p.sintomas || '';
        document.getElementById('hc-observaciones').value = p.observaciones || '';
        document.getElementById('hc-recordatorio').value = p.recordatorio || '';
        document.getElementById('hc-actividad-desc').value = p.actividad_desc || '';
        document.getElementById('hc-objetivos').value = p.objetivos || '';

        const actVal = p.actividad || 'ligero';
        document.getElementById('hc-actividad').value = actVal;
        document.querySelectorAll('.activity-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.val === actVal));
        setTimeout(() => document.querySelectorAll('textarea.auto-expand').forEach(tx => { tx.style.height = 'auto'; tx.style.height = (tx.scrollHeight) + 'px'; }), 100);

        if (p.history && p.history.length > 0) {
            const sorted = [...p.history].sort((a, b) => new Date(a.date) - new Date(b.date));
            const last = sorted[sorted.length - 1];
            document.getElementById('peso').value = last.weight || '';
            document.getElementById('talla').value = last.talla || '';
            document.getElementById('c-cintura').value = last.cintura || '';
            document.getElementById('c-cadera').value = last.cadera || '';
            if (last.pliegues) {
                document.getElementById('p-triceps').value = last.pliegues.triceps || '';
                document.getElementById('p-subescapular').value = last.pliegues.sub || '';
                document.getElementById('p-biceps').value = last.pliegues.biceps || '';
                document.getElementById('p-suprailiaco').value = last.pliegues.supra || '';
            }
        } else {
            document.getElementById('peso').value = p.hc_peso || '';
            document.getElementById('talla').value = p.hc_talla || '';
            document.getElementById('c-cintura').value = '';
            document.getElementById('c-cadera').value = '';
            document.querySelectorAll('.pliegue-input').forEach(i => i.value = '');
        }
        this.closePatientModal();
        this.calculateMetrics();
        this.updateChartsData();
        this.renderHistoryTable();
        this.switchTab('historia');
    },
    createNewPatient: function () {
        this.currentPatientId = null;
        document.getElementById('current-patient-name').innerText = "Nuevo Paciente";
        document.querySelectorAll('input, textarea').forEach(el => el.value = "");
        document.getElementById('hc-genero').value = "male";
        document.querySelectorAll('textarea.auto-expand').forEach(tx => tx.style.height = 'auto');
        if (this.chartInstances.weight) { this.chartInstances.weight.destroy(); this.chartInstances.weight = null; }
        if (this.chartInstances.fat) { this.chartInstances.fat.destroy(); this.chartInstances.fat = null; }
        const tbody = document.getElementById('history-table-body');
        if (tbody) tbody.innerHTML = '';
        this.closePatientModal();
        this.switchTab('historia');
    },
    deletePatient: function (id) {
        if (confirm('¿Eliminar paciente?')) {
            this.deletePatientFromCloud(id).then(() => {
                this.patients = this.patients.filter(p => p.id !== id);
                if (this.currentPatientId === id) this.createNewPatient();
                this.renderPatientList(document.getElementById('patient-search').value);
                this.showToast("Paciente eliminado");
            });
        }
    },

    // Calculos
    calculateAge: function () {
        const dobInput = document.getElementById('hc-nacimiento').value;
        if (dobInput) {
            const age = Math.abs(new Date(Date.now() - new Date(dobInput).getTime()).getUTCFullYear() - 1970);
            document.getElementById('hc-edad').value = age;
        }
    },
    setActivity: function (btn) {
        document.querySelectorAll('.activity-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('hc-actividad').value = btn.dataset.val;
    },
    calculateMetrics: function () {
        const peso = parseFloat(document.getElementById('peso').value);
        const talla = parseFloat(document.getElementById('talla').value);
        if (peso && talla) {
            const imc = peso / ((talla / 100) ** 2);
            document.getElementById('result-imc').innerText = imc.toFixed(1);
            const lbl = document.getElementById('result-imc-class');
            if (imc < 18.5) { lbl.innerText = 'Bajo peso'; lbl.style.color = '#f59e0b'; }
            else if (imc >= 25) { lbl.innerText = imc < 30 ? 'Sobrepeso' : 'Obesidad'; lbl.style.color = imc < 30 ? '#f59e0b' : '#ef4444'; }
            else { lbl.innerText = 'Normopeso'; lbl.style.color = '#22c55e'; }
        } else {
            document.getElementById('result-imc').innerText = '--';
            document.getElementById('result-imc-class').innerText = 'Pendiente';
        }
        const cin = parseFloat(document.getElementById('c-cintura').value);
        const cad = parseFloat(document.getElementById('c-cadera').value);
        if (cin && cad) document.getElementById('result-icc').innerText = (cin / cad).toFixed(2);

        const tri = parseFloat(document.getElementById('p-triceps').value) || 0;
        const sub = parseFloat(document.getElementById('p-subescapular').value) || 0;
        const gen = document.getElementById('hc-genero').value;
        if (tri && sub) {
            const sum = tri + sub;
            let fat = (gen === 'male') ? (sum * 0.4) : (sum * 0.55);
            document.getElementById('result-fat').innerText = fat.toFixed(1) + '%';
        }
    },

    // Historial manual y edición (Simplificado para el ejemplo, pero completo en lógica)
    openHistoryModal: function () {
        if (!this.currentPatientId) { this.showToast("Selecciona un paciente"); return; }
        this.editingDate = null; document.getElementById('history-modal').classList.add('open');
        document.getElementById('history-modal-title').innerText = "Agregar Registro";
        document.getElementById('hist-date').value = new Date().toISOString().split('T')[0];
        document.getElementById('hist-weight').value = ''; document.getElementById('hist-fat').value = ''; document.getElementById('hist-talla').value = '';
    },
    closeHistoryModal: function () { document.getElementById('history-modal').classList.remove('open'); },
    saveManualHistory: async function () {
        const date = document.getElementById('hist-date').value;
        const w = parseFloat(document.getElementById('hist-weight').value);
        if (!date || !w) return;
        const p = this.patients.find(x => x.id === this.currentPatientId);
        if (!p.history) p.history = [];
        if (this.editingDate && this.editingDate !== date) p.history = p.history.filter(h => h.date !== this.editingDate);
        const idx = p.history.findIndex(h => h.date === date);
        const entry = { date: date, weight: w, fat: parseFloat(document.getElementById('hist-fat').value) || 0, talla: parseFloat(document.getElementById('hist-talla').value) || 0, manual: true };
        if (idx >= 0) p.history[idx] = { ...p.history[idx], ...entry }; else p.history.push(entry);
        await this.savePatientToCloud(p);
        this.closeHistoryModal(); this.updateChartsData(); this.updatePanelKPIs(); this.renderHistoryTable(); this.showToast("Historial actualizado");
    },
    editHistoryEntry: function (date) {
        const p = this.patients.find(x => x.id === this.currentPatientId);
        const h = p.history.find(x => x.date === date);
        this.editingDate = date;
        document.getElementById('history-modal').classList.add('open');
        document.getElementById('history-modal-title').innerText = "Editar Registro";
        document.getElementById('hist-date').value = h.date;
        document.getElementById('hist-weight').value = h.weight;
        document.getElementById('hist-fat').value = h.fat;
        document.getElementById('hist-talla').value = h.talla;
    },
    deleteHistoryEntry: function (date) {
        if (confirm('¿Borrar registro?')) {
            const p = this.patients.find(x => x.id === this.currentPatientId);
            p.history = p.history.filter(h => h.date !== date);
            this.savePatientToCloud(p).then(() => {
                this.updateChartsData(); this.updatePanelKPIs(); this.renderHistoryTable();
            });
        }
    },
    renderHistoryTable: function () {
        const tbody = document.getElementById('history-table-body');
        if (!tbody) return; tbody.innerHTML = '';
        const p = this.patients.find(x => x.id === this.currentPatientId);
        if (!p || !p.history || p.history.length === 0) { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:10px;color:var(--text-muted)">Sin datos</td></tr>'; return; }
        const sorted = [...p.history].sort((a, b) => new Date(b.date) - new Date(a.date));
        sorted.forEach(h => {
            const tr = document.createElement('tr'); tr.style.borderBottom = '1px solid var(--border-color)';
            tr.innerHTML = `<td style="padding:12px;">${new Date(h.date).toLocaleDateString()}</td><td style="padding:12px;">${h.weight}</td><td style="padding:12px;">${h.talla || '-'}</td><td style="padding:12px;">${h.fat || '-'}</td><td style="padding:12px;text-align:right;"><button class="action-btn btn-select" onclick="app.editHistoryEntry('${h.date}')"><i class="fa-solid fa-pen"></i></button><button class="action-btn btn-delete" onclick="app.deleteHistoryEntry('${h.date}')"><i class="fa-solid fa-trash"></i></button></td>`;
            tbody.appendChild(tr);
        });
    },
    updatePanelKPIs: function () {
        const p = this.patients.find(x => x.id === this.currentPatientId);
        const elInitial = document.getElementById('val-peso-inicial');
        const elCurrent = document.getElementById('val-peso-actual');
        const elChange = document.getElementById('val-cambio-total');
        if (!p || !p.history || p.history.length === 0) { elInitial.innerText = '--'; elCurrent.innerText = '--'; elChange.innerText = '--'; return; }
        const hist = [...p.history].sort((a, b) => new Date(a.date) - new Date(b.date));
        const first = hist[0], last = hist[hist.length - 1], diff = last.weight - first.weight;
        elInitial.innerText = first.weight + ' kg';
        elCurrent.innerText = last.weight + ' kg';
        elChange.innerText = (diff > 0 ? '+' : '') + diff.toFixed(1) + ' kg';
        elChange.className = diff < 0 ? 'kpi-value green' : 'kpi-value';
    },
    updateChartsData: function () {
        const p = this.patients.find(x => x.id === this.currentPatientId);
        if (this.chartInstances.weight) { this.chartInstances.weight.destroy(); this.chartInstances.weight = null; }
        if (this.chartInstances.fat) { this.chartInstances.fat.destroy(); this.chartInstances.fat = null; }
        if (!p || !p.history || p.history.length === 0) { this.renderCharts(); return; }
        this.renderCharts();
        const hist = [...p.history].sort((a, b) => new Date(a.date) - new Date(b.date));
        const labels = hist.map(h => new Date(h.date).toLocaleDateString('es-ES', { month: 'short', day: 'numeric' }));
        this.chartInstances.weight.data.labels = labels;
        this.chartInstances.weight.data.datasets[0].data = hist.map(h => h.weight);
        this.chartInstances.weight.update();
        this.chartInstances.fat.data.labels = labels;
        this.chartInstances.fat.data.datasets[0].data = hist.map(h => h.fat || 0);
        this.chartInstances.fat.update();
    },
    renderCharts: function () {
        const ctxW = document.getElementById('weightChart').getContext('2d');
        const ctxF = document.getElementById('fatChart').getContext('2d');
        const isDark = document.body.classList.contains('dark-mode');
        const gridC = isDark ? '#334155' : '#e5e7eb';
        const opts = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: gridC } }, x: { grid: { display: false } } } };
        this.chartInstances.weight = new Chart(ctxW, { type: 'line', data: { labels: [], datasets: [{ label: 'Peso', data: [], borderColor: '#0284c7', fill: true, tension: 0.4 }] }, options: opts });
        this.chartInstances.fat = new Chart(ctxF, { type: 'bar', data: { labels: [], datasets: [{ label: '% Grasa', data: [], backgroundColor: '#38bdf8', borderRadius: 4 }] }, options: opts });
    },
    showToast: function (msg) { const t = document.getElementById('toast'); t.innerText = msg; t.className = 'show'; setTimeout(() => t.className = '', 3000); }
};

document.addEventListener('DOMContentLoaded', () => { appAuth.init(); });
window.appAuth = appAuth;
window.app = app;

// === SISTEMA DE ACTUALIZACIONESg ===
ipcRenderer.on('checking_for_update', () => {
    app.showToast('🔍 Buscando actualizaciones...');
});

ipcRenderer.on('update_available', (event, info) => {
    app.showToast(`🎉 Nueva versión ${info.version} disponible. Descargando...`);
});

ipcRenderer.on('update_not_available', (event, info) => {
    const versionText = info && info.version ? ` (v${info.version})` : '';
    app.showToast(`✅ Estás usando la última versión${versionText}`);
});

ipcRenderer.on('download_progress', (event, progressObj) => {
    const percent = progressObj.percent.toFixed(0);
    const downloaded = (progressObj.transferred / 1024 / 1024).toFixed(1);
    const total = (progressObj.total / 1024 / 1024).toFixed(1);

    app.showToast(`📥 Descargando: ${percent}% (${downloaded}/${total} MB)`);
});

ipcRenderer.on('update_downloaded', (event, info) => {
    const versionText = info && info.version ? info.version : 'nueva versión';

    const shouldUpdate = confirm(
        `✅ Actualización a ${versionText} descargada!\n\n` +
        '¿Deseas reiniciar la aplicación ahora para instalarla?\n\n' +
        '⚠️ Asegúrate de haber guardado tu trabajo antes de continuar.'
    );

    if (shouldUpdate) {
        ipcRenderer.send('restart_app');
    } else {
        app.showToast('💾 La actualización se instalará al cerrar la app');
    }
});

ipcRenderer.on('update_error', (event, errorMessage) => {
    console.error('Error de actualización:', errorMessage);
    app.showToast('❌ Error al buscar actualizaciones. Intenta más tarde.');
});