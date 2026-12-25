const API_URL = "https://mahesh-portfolio-no22.onrender.com/api";
const BACKEND_URL = "https://mahesh-portfolio-no22.onrender.com";

let activeProjectIndex = 0;


// ==========================================
// LOAD PUBLIC PROJECTS
// ==========================================

async function loadPublicProjects() {
    const container = document.getElementById("public-projects-list");
    const counter = document.getElementById("works-counter");

    if (!container) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/projects`);

        if (!response.ok) {
            throw new Error("Unable to load projects");
        }

        const projects = await response.json();
        container.innerHTML = "";

        if (!Array.isArray(projects) || projects.length === 0) {
            container.classList.remove("is-carousel");
            container.innerHTML = `<p class="empty-message">Projects will be added soon.</p>`;
            if (counter) counter.textContent = "00 / 00";
            return;
        }

        container.classList.add("is-carousel");

        projects.forEach(function (project, index) {
            const card = document.createElement("article");
            card.className = "project-card" + (index === 0 ? " is-active" : "");
            card.dataset.index = String(index);

            let projectImage = "";
            if (project.image_path && project.image_path.trim()) {
                const rawPath = project.image_path.trim();
                const imageUrl = /^https?:\/\//i.test(rawPath)
                    ? rawPath
                    : `${BACKEND_URL}/${rawPath.replace(/^\/+/, "")}`;
                projectImage = `
                    <div class="project-image">
                        <img
                            src="${escapeAttribute(imageUrl)}"
                            alt="${escapeAttribute(project.name)}"
                            loading="lazy"
                            onerror="this.parentElement.style.display='none';"
                        >
                    </div>
                `;
            }

            let githubButton = "";
            if (project.github_url && project.github_url.trim()) {
                githubButton = `
                    <a
                        href="${escapeAttribute(project.github_url)}"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="project-github"
                    >
                        View on GitHub ↗
                    </a>
                `;
            }

            let technologiesHTML = "";
            if (project.technologies && project.technologies.trim()) {
                const technologies = project.technologies.split(",");
                technologiesHTML = `
                    <div class="project-technologies">
                        ${technologies
                            .map(function (tech) {
                                return `<span>${escapeHtml(tech.trim())}</span>`;
                            })
                            .join("")}
                    </div>
                `;
            }

            card.innerHTML = `
                ${projectImage}
                <div class="project-content">
                    <h3>${escapeHtml(project.name)}</h3>
                    <p>${escapeHtml(project.description)}</p>
                    ${technologiesHTML}
                    ${githubButton}
                </div>
            `;

            card.addEventListener("click", function (event) {
                if (event.target.closest("a")) return;
                focusProject(index);
                openProjectModal(project);
            });

            container.appendChild(card);
        });

        activeProjectIndex = 0;
        updateWorksCounter();
    } catch (error) {
        console.error("Project loading error:", error);
        container.classList.remove("is-carousel");
        container.innerHTML = `<p class="error-message">Unable to load projects.</p>`;
        if (counter) counter.textContent = "00 / 00";
    }
}


// ==========================================
// PROJECTS WHEEL / CAROUSEL CONTROLS
// ==========================================

function focusProject(index) {
    const container = document.getElementById("public-projects-list");
    if (!container) return;

    const cards = container.querySelectorAll(".project-card");
    if (cards.length === 0) return;

    activeProjectIndex = (index + cards.length) % cards.length;

    cards.forEach(function (card, i) {
        card.classList.toggle("is-active", i === activeProjectIndex);
    });

    const target = cards[activeProjectIndex];
    if (target) {
        target.scrollIntoView({
            behavior: "smooth",
            inline: "center",
            block: "nearest"
        });
    }

    updateWorksCounter();
}

function updateWorksCounter() {
    const container = document.getElementById("public-projects-list");
    const counter = document.getElementById("works-counter");
    if (!container || !counter) return;

    const total = container.querySelectorAll(".project-card").length;
    if (total === 0) {
        counter.textContent = "00 / 00";
        return;
    }

    const current = String(activeProjectIndex + 1).padStart(2, "0");
    const totalStr = String(total).padStart(2, "0");
    counter.textContent = `${current} / ${totalStr}`;
}

function setupWorksControls() {
    const prevBtn = document.getElementById("works-prev");
    const nextBtn = document.getElementById("works-next");

    if (prevBtn) {
        prevBtn.addEventListener("click", function () {
            focusProject(activeProjectIndex - 1);
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener("click", function () {
            focusProject(activeProjectIndex + 1);
        });
    }
}


// ==========================================
// LOAD PUBLIC CERTIFICATES
// ==========================================

async function loadPublicCertificates() {
    const container = document.getElementById("public-certificates-list");

    if (!container) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/certificates`);

        if (!response.ok) {
            throw new Error("Unable to load certificates");
        }

        const certificates = await response.json();
        container.innerHTML = "";

        if (!Array.isArray(certificates) || certificates.length === 0) {
            container.innerHTML = `<p class="empty-message">Certificates will be added soon.</p>`;
            return;
        }

        certificates.forEach(function (certificate) {
            const card = document.createElement("div");
            card.className = "certificate-card";

            card.innerHTML = `
                <div class="certificate-info">
                    <div class="certificate-icon">PDF</div>
                    <div>
                        <h3>${escapeHtml(certificate.name)}</h3>
                        <p>Uploaded: ${formatDate(certificate.uploaded_at)}</p>
                    </div>
                </div>
                <div class="certificate-actions">
                    <button
                        class="view-btn"
                        type="button"
                        onclick="viewCertificate(${certificate.id})"
                    >
                        View Certificate ↗
                    </button>
                </div>
            `;

            container.appendChild(card);
        });
    } catch (error) {
        console.error("Certificate loading error:", error);
        container.innerHTML = `<p class="error-message">Unable to load certificates.</p>`;
    }
}

function viewCertificate(id) {
    window.open(`${API_URL}/certificates/${id}/file`, "_blank");
}


// ==========================================
// SCROLL EFFECTS (NAV, REVEAL, EXPANDING FRAME)
// ==========================================

function setupScrollEffects() {
    const navbar = document.getElementById("navbar");
    const frame = document.getElementById("expanding-frame");

    const onScroll = function () {
        const y = window.scrollY;

        if (navbar) {
            navbar.classList.toggle("scrolled", y > 40);
        }

        if (frame) {
            const rect = frame.getBoundingClientRect();
            const vh = window.innerHeight || 1;
            const progress = Math.min(1, Math.max(0, 1 - rect.top / vh));
            const scale = 0.9 + progress * 0.1;
            frame.style.transform = `scale(${scale.toFixed(3)})`;
        }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const reveals = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window && reveals.length > 0) {
        const observer = new IntersectionObserver(
            function (entries) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12 }
        );

        reveals.forEach(function (el) {
            observer.observe(el);
        });
    } else {
        reveals.forEach(function (el) {
            el.classList.add("visible");
        });
    }
}


// ==========================================
// HORIZONTAL TIMELINE DRAG SCROLL
// ==========================================

function setupTimelineDrag() {
    const track = document.getElementById("timeline-track");
    if (!track) return;

    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;

    track.addEventListener("mousedown", function (e) {
        isDown = true;
        startX = e.pageX - track.offsetLeft;
        scrollLeft = track.scrollLeft;
    });

    window.addEventListener("mouseup", function () {
        isDown = false;
    });

    track.addEventListener("mousemove", function (e) {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - track.offsetLeft;
        track.scrollLeft = scrollLeft - (x - startX) * 1.4;
    });
}


// ==========================================
// HELPERS
// ==========================================

function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value || "";
    return div.innerHTML;
}

function escapeAttribute(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function formatDate(dateString) {
    if (!dateString) return "";

    const date = new Date(dateString.replace(" ", "T"));
    if (Number.isNaN(date.getTime())) {
        return dateString;
    }

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}


// ==========================================
// MOBILE HAMBURGER MENU
// ==========================================

function setupMobileMenu() {
    const menuToggle = document.getElementById("menu-toggle");
    const navMenu = document.getElementById("nav-menu");

    if (!menuToggle || !navMenu) {
        return;
    }

    menuToggle.addEventListener("click", function (event) {
        event.stopPropagation();
        const isOpen = navMenu.classList.toggle("active");
        menuToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
        menuToggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
    });

    navMenu.querySelectorAll(".nav-links a").forEach(function (link) {
        link.addEventListener("click", function () {
            navMenu.classList.remove("active");
            menuToggle.setAttribute("aria-expanded", "false");
            menuToggle.setAttribute("aria-label", "Open navigation menu");
        });
    });

    document.addEventListener("click", function (event) {
        if (!navMenu.contains(event.target) && !menuToggle.contains(event.target)) {
            navMenu.classList.remove("active");
            menuToggle.setAttribute("aria-expanded", "false");
            menuToggle.setAttribute("aria-label", "Open navigation menu");
        }
    });
}


function applySavedProfilePhoto() {
    const img = document.getElementById("hero-profile-photo");
    if (img) {
        try {
            const saved = localStorage.getItem("portfolio_profile_photo");
            if (saved && saved.startsWith("data:image/")) {
                img.src = saved;
            }
        } catch {
            // Ignore storage errors
        }
    }

    try {
        const effect = localStorage.getItem("portfolio_photo_effect");
        if (effect) {
            document.body.dataset.photoEffect = effect;
        }
    } catch {
        // Ignore storage errors
    }
}

function openProjectModal(project) {
    const modal = document.getElementById("project-modal");
    if (!modal || !project) return;

    const title = document.getElementById("modal-project-title");
    const desc = document.getElementById("modal-project-description");
    const tech = document.getElementById("modal-project-tech");
    const imgWrap = document.getElementById("modal-project-image-wrap");
    const img = document.getElementById("modal-project-image");
    const githubLink = document.getElementById("modal-project-github");
    const demoLink = document.getElementById("modal-project-demo");

    if (title) title.textContent = project.name || "Project";
    if (desc) desc.textContent = project.description || "";

    if (tech) {
        tech.innerHTML = (project.technologies || "")
            .split(",")
            .map(function (t) { return t.trim(); })
            .filter(Boolean)
            .map(function (t) { return `<span>${escapeHtml(t)}</span>`; })
            .join("");
    }

    if (imgWrap && img && project.image_path && project.image_path.trim()) {
        const rawPath = project.image_path.trim();
        img.src = /^https?:\/\//i.test(rawPath)
            ? rawPath
            : `${BACKEND_URL}/${rawPath.replace(/^\/+/, "")}`;
        img.alt = project.name || "Project image";
        imgWrap.hidden = false;
    } else if (imgWrap) {
        imgWrap.hidden = true;
    }

    if (githubLink && project.github_url && /^https?:\/\//i.test(project.github_url.trim())) {
        githubLink.href = project.github_url.trim();
        githubLink.hidden = false;
    } else if (githubLink) {
        githubLink.hidden = true;
    }

    const demoUrl = project.live_url || project.demo_url || "";
    if (demoLink && demoUrl && /^https?:\/\//i.test(demoUrl.trim())) {
        demoLink.href = demoUrl.trim();
        demoLink.hidden = false;
    } else if (demoLink) {
        demoLink.hidden = true;
    }

    modal.hidden = false;
}

function setupProjectModal() {
    const modal = document.getElementById("project-modal");
    const closeBtn = document.getElementById("modal-close");
    const backdrop = document.getElementById("project-modal-backdrop");
    if (!modal) return;

    const close = function () {
        modal.hidden = true;
    };

    if (closeBtn) closeBtn.addEventListener("click", close);
    if (backdrop) backdrop.addEventListener("click", close);
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && !modal.hidden) close();
    });
}

function setupContactForm() {
    const form = document.getElementById("contact-form");
    const status = document.getElementById("contact-form-status");
    if (!form) return;

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        const name = (document.getElementById("contact-name")?.value || "").trim();
        const email = (document.getElementById("contact-email")?.value || "").trim();
        const message = (document.getElementById("contact-message")?.value || "").trim();
        if (!name || !email || !message) return;

        const subject = encodeURIComponent(`Portfolio inquiry from ${name}`);
        const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
        if (status) {
            status.textContent = "Opening your email app with this message...";
        }
        window.location.href = `mailto:maheshbainoor42@gmail.com?subject=${subject}&body=${body}`;
        form.reset();
    });
}

// ==========================================
// PAGE LOAD
// ==========================================

document.addEventListener("DOMContentLoaded", function () {
    applySavedProfilePhoto();
    loadPublicProjects();
    loadPublicCertificates();
    setupWorksControls();
    setupProjectModal();
    setupContactForm();
    setupScrollEffects();
    setupTimelineDrag();
    setupMobileMenu();
});
