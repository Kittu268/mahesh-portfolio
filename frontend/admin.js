function getBackendBaseUrl() {
    return "https://mahesh-portfolio-no22.onrender.com";
}

const BACKEND_URL = getBackendBaseUrl();
const API_URL = `${BACKEND_URL}/api`;
const ORDER_KEY = "portfolio_project_order";
const PROFILE_KEY = "portfolio_profile_settings";

const DEFAULT_PROFILE = {
    name: "Mahesh Bainoor",
    location: "Bengaluru, IN",
    headline: "Software Developer & Builder",
    bio: "I specialize in building responsive, interactive applications across the stack — from C++ and Java/Spring Boot backends to modern HTML, CSS, JavaScript, and React interfaces.",
    email: "maheshbainoor42@gmail.com",
    phone: "+91 9964526962",
    skills: "C++, HTML, CSS, JavaScript, React, SQLite, Git"
};

let authToken = localStorage.getItem("portfolio_admin_token") || null;
let allProjects = [];
let allCertificates = [];
let draggedProjectId = null;

// ==========================================
// HELPERS
// ==========================================

function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function safeUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return "";
    const trimmed = rawUrl.trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith("/")) return `${BACKEND_URL}${trimmed}`;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
        return `${BACKEND_URL}/${trimmed.replace(/^\/+/, "")}`;
    }
    return "";
}

function setStatus(id, message, type = "") {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = message;
    el.className = "form-status" + (type ? ` is-${type}` : "");
}

function readJsonResponse(response) {
    return response.text().then(text => {
        if (!text) return {};
        try {
            return JSON.parse(text);
        } catch {
            return { message: text };
        }
    });
}

function getAuthHeaders() {
    return authToken ? { Authorization: `Bearer ${authToken}` } : {};
}

function updateStats() {
    const p = document.getElementById("stat-projects");
    const c = document.getElementById("stat-certificates");
    const s = document.getElementById("stat-skills");
    const u = document.getElementById("stat-updated");

    if (p) p.textContent = String(allProjects.length);
    if (c) c.textContent = String(allCertificates.length);

    const profile = loadProfileFromStorage();
    const skillCount = (profile.skills || "")
        .split(",")
        .map(x => x.trim())
        .filter(Boolean).length;
    if (s) s.textContent = String(skillCount);

    if (u) {
        u.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
}

// ==========================================
// AUTH & VIEW
// ==========================================

function showLogin(message = "") {
    const loginSection = document.getElementById("login-section");
    const dashboardSection = document.getElementById("dashboard-section");
    if (loginSection) loginSection.hidden = false;
    if (dashboardSection) dashboardSection.hidden = true;
    if (message) setStatus("login-status", message, "error");
}

function showDashboard() {
    const loginSection = document.getElementById("login-section");
    const dashboardSection = document.getElementById("dashboard-section");
    if (loginSection) loginSection.hidden = true;
    if (dashboardSection) dashboardSection.hidden = false;

    populateProfileForm();
    loadProjects();
    loadCertificates();
}

function logout(message = "") {
    if (authToken) {
        fetch(`${API_URL}/logout`, {
            method: "POST",
            headers: { ...getAuthHeaders() }
        }).catch(() => {});
    }
    authToken = null;
    localStorage.removeItem("portfolio_admin_token");
    const loginForm = document.getElementById("login-form");
    if (loginForm) loginForm.reset();
    showLogin(message);
}

async function login(event) {
    event.preventDefault();
    const username = document.getElementById("username")?.value.trim();
    const password = document.getElementById("password")?.value;
    const button = document.querySelector('#login-form button[type="submit"]');

    if (!username || !password) {
        setStatus("login-status", "Please enter username and password.", "error");
        return;
    }

    if (button) button.disabled = true;
    setStatus("login-status", "Signing in...");

    try {
        const response = await fetch(`${API_URL}/login`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ username, password }).toString()
        });
        const data = await readJsonResponse(response);

        if (response.status === 401) {
            setStatus("login-status", "Wrong username or password.", "error");
            const psw = document.getElementById("password");
            if (psw) psw.value = "";
            return;
        }
        if (!response.ok || !data.token) {
            setStatus("login-status", data.message || `Login failed (HTTP ${response.status}).`, "error");
            return;
        }

        authToken = data.token;
        localStorage.setItem("portfolio_admin_token", authToken);
        document.getElementById("login-form")?.reset();
        showDashboard();
    } catch {
        setStatus("login-status", "Unable to connect to backend.", "error");
    } finally {
        if (button) button.disabled = false;
    }
}

// ==========================================
// SIDEBAR TABS
// ==========================================

function setupTabs() {
    const navItems = document.querySelectorAll(".nav-item[data-tab]");
    const titles = {
        projects: "Projects",
        certificates: "Certificates",
        profile: "Profile & Skills"
    };

    navItems.forEach(btn => {
        btn.addEventListener("click", () => {
            const tab = btn.dataset.tab;
            navItems.forEach(i => i.classList.toggle("active", i === btn));
            document.querySelectorAll(".tab-panel").forEach(panel => {
                const isTarget = panel.id === `tab-${tab}`;
                panel.hidden = !isTarget;
                panel.classList.toggle("active", isTarget);
            });
            const titleEl = document.getElementById("page-title");
            if (titleEl && titles[tab]) titleEl.textContent = titles[tab];
        });
    });
}

// ==========================================
// PROJECT ORDER (DRAG & DROP)
// ==========================================

function getSavedOrder() {
    try {
        const parsed = JSON.parse(localStorage.getItem(ORDER_KEY) || "[]");
        return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
        return [];
    }
}

function saveOrder(projects) {
    localStorage.setItem(ORDER_KEY, JSON.stringify(projects.map(p => String(p.id))));
}

function applySavedOrder(projects) {
    const order = getSavedOrder();
    if (!order.length) return projects;
    return [...projects].sort((a, b) => {
        const ia = order.indexOf(String(a.id));
        const ib = order.indexOf(String(b.id));
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
    });
}

// ==========================================
// PROJECTS: LOAD, SEARCH, EDIT, REORDER, DELETE
// ==========================================

async function loadProjects() {
    const container = document.getElementById("admin-projects-list");
    if (!container) return;
    container.innerHTML = `<p class="empty-message">Loading projects...</p>`;

    try {
        const response = await fetch(`${API_URL}/projects`, { headers: { ...getAuthHeaders() } });
        const data = await readJsonResponse(response);

        if (response.status === 401) {
            logout("Your session expired. Please sign in again.");
            return;
        }
        if (!response.ok || !Array.isArray(data)) {
            container.innerHTML = `<p class="empty-message">Unable to load projects (HTTP ${response.status}).</p>`;
            return;
        }

        allProjects = applySavedOrder(data);
        renderProjects();
        updateStats();
    } catch {
        container.innerHTML = `<p class="empty-message">Unable to connect to the backend.</p>`;
    }
}

function renderProjects() {
    const container = document.getElementById("admin-projects-list");
    const query = (document.getElementById("projects-search")?.value || "").trim().toLowerCase();
    if (!container) return;

    const filtered = allProjects.filter(project => {
        if (!query) return true;
        const hay = `${project.name || ""} ${project.description || ""} ${project.technologies || ""}`.toLowerCase();
        return hay.includes(query);
    });

    if (filtered.length === 0) {
        container.innerHTML = `<p class="empty-message">${query ? "No matching projects found." : "No projects added yet."}</p>`;
        return;
    }

    container.innerHTML = "";
    filtered.forEach(project => {
        const card = document.createElement("div");
        card.className = "admin-project-card";
        card.draggable = true;
        card.dataset.projectId = String(project.id);

        const imageSrc = safeUrl(project.image_path || project.image_url || "");
        const githubHref = safeUrl(project.github_url || "");
        const name = escapeHtml(project.name || "Untitled Project");
        const desc = escapeHtml(project.description || "");
        const tech = escapeHtml(project.technologies || "");

        card.innerHTML = `
            ${imageSrc ? `<img src="${escapeHtml(imageSrc)}" alt="${name}" class="admin-project-image" onerror="this.style.display='none';">` : ""}
            <div class="admin-project-content">
                <h3>${name}</h3>
                <p>${desc}</p>
                ${tech ? `<p class="admin-meta">${tech}</p>` : ""}
                <div class="card-actions">
                    ${githubHref ? `<a href="${escapeHtml(githubHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">GitHub ↗</a>` : ""}
                    <button type="button" class="btn btn-outline btn-sm edit-project-btn">Edit</button>
                    <button type="button" class="btn btn-danger btn-sm delete-project-btn">Delete</button>
                </div>
            </div>
        `;

        card.querySelector(".edit-project-btn")?.addEventListener("click", () => startEditProject(project));
        card.querySelector(".delete-project-btn")?.addEventListener("click", () => deleteProject(project.id));

        card.addEventListener("dragstart", () => {
            draggedProjectId = String(project.id);
            card.classList.add("is-dragging");
        });
        card.addEventListener("dragend", () => {
            draggedProjectId = null;
            card.classList.remove("is-dragging");
            container.querySelectorAll(".is-drag-over").forEach(el => el.classList.remove("is-drag-over"));
        });
        card.addEventListener("dragover", e => {
            e.preventDefault();
            if (draggedProjectId && draggedProjectId !== String(project.id)) {
                card.classList.add("is-drag-over");
            }
        });
        card.addEventListener("dragleave", () => card.classList.remove("is-drag-over"));
        card.addEventListener("drop", e => {
            e.preventDefault();
            card.classList.remove("is-drag-over");
            const targetId = String(project.id);
            if (!draggedProjectId || draggedProjectId === targetId) return;

            const fromIdx = allProjects.findIndex(p => String(p.id) === draggedProjectId);
            const toIdx = allProjects.findIndex(p => String(p.id) === targetId);
            if (fromIdx === -1 || toIdx === -1) return;

            const [moved] = allProjects.splice(fromIdx, 1);
            allProjects.splice(toIdx, 0, moved);
            saveOrder(allProjects);
            renderProjects();
            setStatus("project-status", "Project order updated.", "success");
        });

        container.appendChild(card);
    });
}

function startEditProject(project) {
    document.getElementById("editing-project-id").value = String(project.id);
    document.getElementById("project-name").value = project.name || "";
    document.getElementById("project-description").value = project.description || "";
    document.getElementById("project-github").value = project.github_url || "";
    document.getElementById("project-technologies").value = project.technologies || "";
    document.getElementById("project-form-title").textContent = "Edit Project";
    document.getElementById("project-submit-btn").textContent = "Save Changes";
    document.getElementById("cancel-project-edit").hidden = false;

    const preview = document.getElementById("project-image-preview");
    const wrap = document.getElementById("project-image-preview-wrap");
    const existingImg = safeUrl(project.image_path || project.image_url || "");
    if (existingImg && preview && wrap) {
        preview.src = existingImg;
        wrap.hidden = false;
    }

    document.getElementById("project-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
}

function resetProjectForm() {
    document.getElementById("project-form")?.reset();
    document.getElementById("editing-project-id").value = "";
    document.getElementById("project-form-title").textContent = "Add Project";
    document.getElementById("project-submit-btn").textContent = "Add Project";
    document.getElementById("cancel-project-edit").hidden = true;
    clearImagePreview();
}

function clearImagePreview() {
    const input = document.getElementById("project-image");
    const preview = document.getElementById("project-image-preview");
    const wrap = document.getElementById("project-image-preview-wrap");
    if (input) input.value = "";
    if (preview) preview.src = "";
    if (wrap) wrap.hidden = true;
}

function setupImagePreview() {
    const input = document.getElementById("project-image");
    const preview = document.getElementById("project-image-preview");
    const wrap = document.getElementById("project-image-preview-wrap");
    const clearBtn = document.getElementById("clear-project-image");

    input?.addEventListener("change", () => {
        const file = input.files?.[0];
        if (!file) {
            clearImagePreview();
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            if (preview) preview.src = String(reader.result || "");
            if (wrap) wrap.hidden = false;
        };
        reader.readAsDataURL(file);
    });

    clearBtn?.addEventListener("click", clearImagePreview);
}

async function submitProject(event) {
    event.preventDefault();
    if (!authToken) {
        logout("Your login session has expired.");
        return;
    }

    const editingId = document.getElementById("editing-project-id")?.value.trim() || "";
    const name = document.getElementById("project-name")?.value.trim() || "";
    const description = document.getElementById("project-description")?.value.trim() || "";
    const githubUrl = document.getElementById("project-github")?.value.trim() || "";
    const technologies = document.getElementById("project-technologies")?.value.trim() || "";
    const imageInput = document.getElementById("project-image");
    const submitBtn = document.getElementById("project-submit-btn");

    if (!name || !description) {
        setStatus("project-status", "Project name and description are required.", "error");
        return;
    }
    if (githubUrl && !/^https?:\/\//i.test(githubUrl)) {
        setStatus("project-status", "GitHub URL must start with http:// or https://.", "error");
        return;
    }

    const url = editingId ? `${API_URL}/projects/${encodeURIComponent(editingId)}` : `${API_URL}/projects`;
    const method = editingId ? "PUT" : "POST";

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = editingId ? "Saving..." : "Adding...";
    }
    setStatus("project-status", editingId ? "Updating project..." : "Adding project...");

    try {
        const hasImage = Boolean(imageInput?.files?.[0]);
        let fetchOptions;

        if (hasImage) {
            const formData = new FormData();
            formData.append("name", name);
            formData.append("description", description);
            formData.append("github_url", githubUrl);
            formData.append("technologies", technologies);
            formData.append("image", imageInput.files[0]);
            fetchOptions = { method, headers: { ...getAuthHeaders() }, body: formData };
        } else {
            const body = new URLSearchParams({ name, description, github_url: githubUrl, technologies });
            fetchOptions = {
                method,
                headers: { ...getAuthHeaders(), "Content-Type": "application/x-www-form-urlencoded" },
                body: body.toString()
            };
        }

        const response = await fetch(url, fetchOptions);
        const data = await readJsonResponse(response);

        if (response.status === 401) {
            logout("Your session expired.");
            return;
        }
        if (!response.ok) {
            setStatus("project-status", data.message || `Failed (${method} HTTP ${response.status}).`, "error");
            return;
        }

        setStatus("project-status", editingId ? "Project updated successfully." : "Project added successfully.", "success");
        resetProjectForm();
        await loadProjects();
    } catch {
        setStatus(
            "project-status",
            editingId
                ? "Edit failed: the live backend may not support PUT /api/projects/:id or CORS for PUT yet. Use Delete + Add Project until redeployed."
                : "Unable to connect to backend.",
            "error"
        );
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = document.getElementById("editing-project-id")?.value ? "Save Changes" : "Add Project";
        }
    }
}

async function deleteProject(id) {
    if (!authToken) {
        logout("Please sign in again.");
        return;
    }
    if (!confirm("Delete this project?")) return;

    try {
        const response = await fetch(`${API_URL}/projects/${encodeURIComponent(id)}`, {
            method: "DELETE",
            headers: { ...getAuthHeaders() }
        });
        const data = await readJsonResponse(response);

        if (response.status === 401) {
            logout("Your session expired.");
            return;
        }
        if (!response.ok) {
            setStatus("project-status", data.message || `Delete failed (HTTP ${response.status}).`, "error");
            return;
        }

        setStatus("project-status", "Project deleted.", "success");
        await loadProjects();
    } catch {
        setStatus("project-status", "Unable to connect to backend.", "error");
    }
}

// ==========================================
// CERTIFICATES: LOAD, SEARCH, EDIT, UPLOAD, DELETE
// ==========================================

async function loadCertificates() {
    const container = document.getElementById("admin-certificates-list");
    if (!container) return;
    container.innerHTML = `<p class="empty-message">Loading certificates...</p>`;

    try {
        const response = await fetch(`${API_URL}/certificates`, { headers: { ...getAuthHeaders() } });
        const data = await readJsonResponse(response);

        if (response.status === 401) {
            logout("Your session expired.");
            return;
        }
        if (!response.ok || !Array.isArray(data)) {
            container.innerHTML = `<p class="empty-message">Unable to load certificates (HTTP ${response.status}).</p>`;
            return;
        }

        allCertificates = data;
        renderCertificates();
        updateStats();
    } catch {
        container.innerHTML = `<p class="empty-message">Unable to connect to backend.</p>`;
    }
}

function renderCertificates() {
    const container = document.getElementById("admin-certificates-list");
    const query = (document.getElementById("certificates-search")?.value || "").trim().toLowerCase();
    if (!container) return;

    const filtered = allCertificates.filter(cert => {
        if (!query) return true;
        return (cert.name || cert.title || "").toLowerCase().includes(query);
    });

    if (filtered.length === 0) {
        container.innerHTML = `<p class="empty-message">${query ? "No matching certificates." : "No certificates uploaded yet."}</p>`;
        return;
    }

    container.innerHTML = "";
    filtered.forEach(cert => {
        const card = document.createElement("div");
        card.className = "admin-certificate-card";
        const fileUrl = cert.id
            ? `${API_URL}/certificates/${encodeURIComponent(cert.id)}/file`
            : safeUrl(cert.file_path || cert.pdf_path || cert.url || "");
        const name = escapeHtml(cert.name || cert.title || "Certificate");

        card.innerHTML = `
            <h3>${name}</h3>
            <div class="card-actions">
                ${fileUrl ? `<a href="${escapeHtml(fileUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">View PDF ↗</a>` : ""}
                ${cert.id ? `<button type="button" class="btn btn-outline btn-sm edit-cert-btn">Edit</button>` : ""}
                ${cert.id ? `<button type="button" class="btn btn-danger btn-sm delete-cert-btn">Delete</button>` : ""}
            </div>
        `;

        card.querySelector(".edit-cert-btn")?.addEventListener("click", () => startEditCertificate(cert));
        card.querySelector(".delete-cert-btn")?.addEventListener("click", () => deleteCertificate(cert.id));
        container.appendChild(card);
    });
}

function startEditCertificate(cert) {
    document.getElementById("editing-certificate-id").value = String(cert.id);
    document.getElementById("certificate-name").value = cert.name || cert.title || "";
    document.getElementById("certificate-form-title").textContent = "Edit Certificate";
    document.getElementById("certificate-submit-btn").textContent = "Save Changes";
    document.getElementById("cancel-certificate-edit").hidden = false;
    document.getElementById("certificate-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
}

function resetCertificateForm() {
    document.getElementById("certificate-form")?.reset();
    document.getElementById("editing-certificate-id").value = "";
    document.getElementById("certificate-form-title").textContent = "Upload Certificate";
    document.getElementById("certificate-submit-btn").textContent = "Upload Certificate";
    document.getElementById("cancel-certificate-edit").hidden = true;
}

async function submitCertificate(event) {
    event.preventDefault();
    if (!authToken) {
        logout("Your session expired.");
        return;
    }

    const editingId = document.getElementById("editing-certificate-id")?.value.trim() || "";
    const name = document.getElementById("certificate-name")?.value.trim() || "";
    const fileInput = document.getElementById("certificate-file");
    const submitBtn = document.getElementById("certificate-submit-btn");

    if (!name) {
        setStatus("certificate-status", "Please enter certificate name.", "error");
        return;
    }
    if (!editingId && (!fileInput?.files || fileInput.files.length === 0)) {
        setStatus("certificate-status", "Please select a certificate PDF.", "error");
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = editingId ? "Saving..." : "Uploading...";
    }
    setStatus("certificate-status", editingId ? "Updating certificate..." : "Uploading certificate...");

    try {
        const url = editingId ? `${API_URL}/certificates/${encodeURIComponent(editingId)}` : `${API_URL}/certificates`;
        const method = editingId ? "PUT" : "POST";
        const formData = new FormData();
        formData.append("name", name);
        if (fileInput?.files?.[0]) formData.append("certificate", fileInput.files[0]);

        const response = await fetch(url, { method, headers: { ...getAuthHeaders() }, body: formData });
        const data = await readJsonResponse(response);

        if (response.status === 401) {
            logout("Your session expired.");
            return;
        }
        if (!response.ok) {
            setStatus("certificate-status", data.message || `Failed (${method} HTTP ${response.status}).`, "error");
            return;
        }

        setStatus("certificate-status", editingId ? "Certificate updated." : "Certificate uploaded.", "success");
        resetCertificateForm();
        await loadCertificates();
    } catch {
        setStatus("certificate-status", "Unable to connect to backend.", "error");
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = document.getElementById("editing-certificate-id")?.value ? "Save Changes" : "Upload Certificate";
        }
    }
}

async function deleteCertificate(id) {
    if (!authToken) {
        logout("Please sign in again.");
        return;
    }
    if (!confirm("Delete this certificate?")) return;

    try {
        const response = await fetch(`${API_URL}/certificates/${encodeURIComponent(id)}`, {
            method: "DELETE",
            headers: { ...getAuthHeaders() }
        });
        const data = await readJsonResponse(response);

        if (response.status === 401) {
            logout("Your session expired.");
            return;
        }
        if (!response.ok) {
            setStatus("certificate-status", data.message || `Delete failed (HTTP ${response.status}).`, "error");
            return;
        }

        setStatus("certificate-status", "Certificate deleted.", "success");
        await loadCertificates();
    } catch {
        setStatus("certificate-status", "Unable to connect to backend.", "error");
    }
}

// ==========================================
// PROFILE & SKILLS EDITOR
// ==========================================

function loadProfileFromStorage() {
    try {
        const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
        return { ...DEFAULT_PROFILE, ...saved };
    } catch {
        return { ...DEFAULT_PROFILE };
    }
}

function populateProfileForm() {
    const p = loadProfileFromStorage();
    document.getElementById("profile-name").value = p.name;
    document.getElementById("profile-location").value = p.location;
    document.getElementById("profile-headline").value = p.headline;
    document.getElementById("profile-bio").value = p.bio;
    document.getElementById("profile-email").value = p.email;
    document.getElementById("profile-phone").value = p.phone;
    document.getElementById("profile-skills").value = p.skills;
}

async function saveProfile(event) {
    event.preventDefault();
    const profile = {
        name: document.getElementById("profile-name").value.trim(),
        location: document.getElementById("profile-location").value.trim(),
        headline: document.getElementById("profile-headline").value.trim(),
        bio: document.getElementById("profile-bio").value.trim(),
        email: document.getElementById("profile-email").value.trim(),
        phone: document.getElementById("profile-phone").value.trim(),
        skills: document.getElementById("profile-skills").value.trim()
    };

    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    updateStats();
    setStatus("profile-status", "Profile & skills saved locally.", "success");

    try {
        const res = await fetch(`${API_URL}/profile`, {
            method: "PUT",
            headers: { ...getAuthHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify(profile)
        });
        if (res.ok) {
            setStatus("profile-status", "Profile & skills saved and synced to backend.", "success");
        }
    } catch {
        // Backend profile endpoint is optional; local save already succeeded.
    }
}

function resetProfile() {
    localStorage.removeItem(PROFILE_KEY);
    populateProfileForm();
    updateStats();
    setStatus("profile-status", "Reset to default profile values.");
}

// ==========================================
// INIT
// ==========================================

const PROFILE_PHOTO_KEY = "portfolio_profile_photo";
const PHOTO_EFFECT_KEY = "portfolio_photo_effect";

function setupProfilePhoto() {
    const input = document.getElementById("profile-photo-input");
    const preview = document.getElementById("profile-photo-preview");
    const removeBtn = document.getElementById("remove-profile-photo");
    const effectSelect = document.getElementById("profile-photo-effect");

    const saved = localStorage.getItem(PROFILE_PHOTO_KEY);
    if (saved && preview) {
        preview.src = saved;
    }

    const savedEffect = localStorage.getItem(PHOTO_EFFECT_KEY) || "default";
    if (effectSelect) {
        effectSelect.value = savedEffect;
        effectSelect.addEventListener("change", () => {
            localStorage.setItem(PHOTO_EFFECT_KEY, effectSelect.value);
            setStatus("profile-status", "Public page photo effect updated!", "success");
        });
    }

    input?.addEventListener("change", () => {
        const file = input.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const dataUrl = String(reader.result || "");
            if (preview) preview.src = dataUrl;
            try {
                localStorage.setItem(PROFILE_PHOTO_KEY, dataUrl);
                setStatus("profile-status", "Profile photo updated on public page!", "success");
            } catch {
                setStatus("profile-status", "Photo is too large to save in browser storage. Try a smaller image.", "error");
            }
        };
        reader.readAsDataURL(file);
    });

    removeBtn?.addEventListener("click", () => {
        localStorage.removeItem(PROFILE_PHOTO_KEY);
        if (input) input.value = "";
        if (preview) preview.src = "profile.jpg";
        setStatus("profile-status", "Reverted to default profile photo.", "success");
    });
}

document.addEventListener("DOMContentLoaded", () => {
    setupTabs();
    setupImagePreview();
    setupProfilePhoto();

    document.getElementById("login-form")?.addEventListener("submit", login);
    document.getElementById("forgot-password")?.addEventListener("click", () => {
        setStatus("login-status", "Password reset is not configured yet. Contact the administrator.");
    });
    document.getElementById("logout-button")?.addEventListener("click", () => logout());
    document.getElementById("refresh-all")?.addEventListener("click", () => {
        loadProjects();
        loadCertificates();
    });

    document.getElementById("project-form")?.addEventListener("submit", submitProject);
    document.getElementById("cancel-project-edit")?.addEventListener("click", resetProjectForm);
    document.getElementById("projects-search")?.addEventListener("input", renderProjects);

    document.getElementById("certificate-form")?.addEventListener("submit", submitCertificate);
    document.getElementById("cancel-certificate-edit")?.addEventListener("click", resetCertificateForm);
    document.getElementById("certificates-search")?.addEventListener("input", renderCertificates);

    document.getElementById("profile-form")?.addEventListener("submit", saveProfile);
    document.getElementById("reset-profile")?.addEventListener("click", resetProfile);

    if (authToken) {
        showDashboard();
    } else {
        showLogin();
    }
});
