
// ==========================================
// FINDIT - SECURE SHARED LOST & FOUND SYSTEM
// ==========================================

// 1. SUPABASE CONNECTION
const SUPABASE_URL = "https://yprdrkivorueanbcxaac.supabase.co";
const SUPABASE_KEY = "sb_publishable_1m-lxaJ62njW89Tofh_c3Q_8xPA5BsK";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let items = [];
let currentImage = "";
let currentUser = null;
let toastTimer;

const $ = id => document.getElementById(id);

const form = $("itemForm");
const reportSection = $("reportSection");
const imageInput = $("image");
const preview = $("imagePreview");
const container = $("itemsContainer");

// ==========================================
// 2. AUTHENTICATION INTERFACE
// ==========================================

const authPanel = document.createElement("section");
authPanel.id = "authPanel";

authPanel.style.cssText = `
    max-width:1100px;
    margin:15px auto;
    padding:18px;
    background:#fff;
    border-radius:12px;
    box-shadow:0 2px 12px rgba(0,0,0,0.07);
`;

authPanel.innerHTML = `
    <div id="authLoggedOut">
        <h3 style="margin-top:0">Account Access</h3>
        <p id="authMessage">Sign in or create an account to report items.</p>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px">
            <button id="showLogin" class="primary-btn" type="button">Login</button>
            <button id="showSignup" class="secondary-btn" type="button">Sign Up</button>
        </div>

        <form id="authForm">
            <div class="field">
                <label>Email Address</label>
                <input id="authEmail" type="email"
                    placeholder="Enter your email" required>
            </div>

            <div class="field">
                <label>Password</label>
                <input id="authPassword" type="password"
                    placeholder="At least 6 characters"
                    minlength="6" required>
            </div>

            <button class="primary-btn" id="authSubmit" type="submit">
                Login
            </button>
        </form>
    </div>

    <div id="authLoggedIn" style="display:none">
        <p id="loggedInText"></p>
        <button id="logoutBtn" class="secondary-btn" type="button">
            Logout
        </button>
    </div>
`;

document.querySelector(".header").insertAdjacentElement("afterend", authPanel);

let authMode = "login";

function setAuthMessage(message) {
    $("authMessage").textContent = message;
}

function updateAuthUI() {
    $("authLoggedOut").style.display = currentUser ? "none" : "block";
    $("authLoggedIn").style.display = currentUser ? "block" : "none";

    if (currentUser) {
        $("loggedInText").textContent =
            "Signed in as: " + currentUser.email;
    }

    $("reportBtn").textContent = currentUser
        ? "+ Report Item"
        : "Login to Report";

    renderItems();
}

$("showLogin").addEventListener("click", () => {
    authMode = "login";
    $("authSubmit").textContent = "Login";
    setAuthMessage("Login to your FindIt account.");
});

$("showSignup").addEventListener("click", () => {
    authMode = "signup";
    $("authSubmit").textContent = "Create Account";
    setAuthMessage("Create your FindIt account.");
});

$("authForm").addEventListener("submit", async event => {
    event.preventDefault();

    const email = $("authEmail").value.trim();
    const password = $("authPassword").value;

    $("authSubmit").disabled = true;
    $("authSubmit").textContent = "Please wait...";

    try {
        if (authMode === "signup") {
            const { data, error } = await db.auth.signUp({
                email,
                password
            });

            if (error) throw error;

            if (data.session) {
                setAuthMessage("Account created successfully!");
            } else {
                setAuthMessage(
                    "Registration successful! Check your email for the verification link, then log in."
                );
            }
        } else {
            const { error } = await db.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            setAuthMessage("Login successful!");
        }

    } catch (error) {
        console.error("Authentication error:", error);
        setAuthMessage(error.message || "Authentication failed.");
    }

    $("authSubmit").disabled = false;
    $("authSubmit").textContent =
        authMode === "signup" ? "Create Account" : "Login";
});

$("logoutBtn").addEventListener("click", async () => {
    const { error } = await db.auth.signOut();

    if (error) {
        console.error(error);
        showToast("Could not log out.");
    } else {
        showToast("Logged out successfully.");
    }
});

// ==========================================
// 3. AUTHENTICATION SESSION
// ==========================================

db.auth.onAuthStateChange((event, session) => {
    currentUser = session?.user || null;

    updateAuthUI();

    // Load reports after the authentication state changes.
    setTimeout(() => loadItems(), 0);
});

// ==========================================
// 4. BASIC FUNCTIONS
// ==========================================

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function showToast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        $("toast").classList.remove("show");
    }, 2500);
}

// ==========================================
// 5. LOAD SHARED REPORTS
// ==========================================

async function loadItems() {
    try {
        const { data, error } = await db
            .from("items")
            .select("id, data, user_id");

        if (error) throw error;

        items = data.map(row => ({
            ...row.data,
            id: row.id,
            user_id: row.user_id
        }));

        renderItems();

    } catch (error) {
        console.error("Loading error:", error);
        showToast("Could not load reports. Check connection.");
    }
}

// ==========================================
// 6. SAVE OR UPDATE REPORT
// ==========================================

async function saveOnlineItem(item, isEditing) {
    if (!currentUser) {
        showToast("Please log in first.");
        return false;
    }

    try {
        let result;

        if (isEditing) {
            result = await db
                .from("items")
                .update({ data: item })
                .eq("id", String(item.id))
                .eq("user_id", currentUser.id);
        } else {
            result = await db
                .from("items")
                .insert({
                    id: String(item.id),
                    data: item,
                    user_id: currentUser.id
                });
        }

        if (result.error) throw result.error;

        return true;

    } catch (error) {
        console.error("Saving error:", error);
        showToast("Could not save report online.");
        return false;
    }
}

// ==========================================
// 7. DELETE REPORT
// ==========================================

async function deleteOnlineItem(id) {
    if (!currentUser) return false;

    try {
        const { error } = await db
            .from("items")
            .delete()
            .eq("id", String(id))
            .eq("user_id", currentUser.id);

        if (error) throw error;

        return true;

    } catch (error) {
        console.error("Delete error:", error);
        showToast("Could not delete report online.");
        return false;
    }
}

// ==========================================
// 8. DASHBOARD
// ==========================================

function updateDashboard() {
    $("totalCount").textContent = items.length;

    $("lostCount").textContent =
        items.filter(item =>
            item.type === "Lost" && item.status === "Active"
        ).length;

    $("foundCount").textContent =
        items.filter(item =>
            item.type === "Found" && item.status === "Active"
        ).length;

    $("resolvedCount").textContent =
        items.filter(item => item.status === "Resolved").length;
}

// ==========================================
// 9. FORM FUNCTIONS
// ==========================================

function resetForm() {
    form.reset();

    $("editId").value = "";
    $("formTitle").textContent = "Report an Item";
    $("saveBtn").textContent = "Submit Report";

    currentImage = "";
    preview.src = "";
    preview.style.display = "none";
}

function openForm() {
    reportSection.classList.add("open");
    reportSection.scrollIntoView({ behavior: "smooth" });
}

function closeForm() {
    reportSection.classList.remove("open");
    resetForm();
}

// ==========================================
// 10. DISPLAY REPORTS
// ==========================================

function renderItems() {
    updateDashboard();

    const search = $("searchInput").value.toLowerCase().trim();
    const type = $("typeFilter").value;
    const category = $("categoryFilter").value;
    const status = $("statusFilter").value;

    const filtered = items.filter(item => {
        const text = [
            item.name,
            item.category,
            item.location,
            item.description,
            item.type
        ].join(" ").toLowerCase();

        return (
            text.includes(search) &&
            (type === "All" || item.type === type) &&
            (category === "All" || item.category === category) &&
            (
                status === "All" ||
                (status === "Active" && item.status === "Active") ||
                (status === "Resolved" && item.status === "Resolved")
            )
        );
    }).sort((a, b) =>
        Number(b.createdAt) - Number(a.createdAt)
    );

    if (!filtered.length) {
        container.innerHTML = `
            <div class="empty">
                <span>🔍</span>
                <h3>No items found</h3>
                <p>Try another search or report a new item.</p>
            </div>`;
        return;
    }

    container.innerHTML = filtered.map(item => {
        const isOwner =
            currentUser && item.user_id === currentUser.id;

        const safeImage =
            typeof item.image === "string" &&
            item.image.startsWith("data:image/")
                ? item.image
                : "";

        return `
        <article class="item-card">
            ${safeImage
                ? `<img class="item-image" src="${safeImage}" alt="Reported item">`
                : `<div class="no-image">📦</div>`
            }

            <div class="item-content">
                <div class="item-top">
                    <span class="tag ${escapeHTML(item.type).toLowerCase()}">
                        ${escapeHTML(item.type)}
                    </span>

                    <span class="tag ${item.status === "Resolved" ? "resolved" : "found"}">
                        ${escapeHTML(item.status)}
                    </span>
                </div>

                <h3>${escapeHTML(item.name)}</h3>

                <p class="description">
                    ${escapeHTML(item.description)}
                </p>

                <div class="item-details">
                    <div>📁 ${escapeHTML(item.category)}</div>
                    <div>📍 ${escapeHTML(item.location)}</div>
                    <div>📅 ${escapeHTML(item.date)}</div>
                    <div class="contact">📞 ${escapeHTML(item.contact)}</div>
                </div>

                ${isOwner ? `
                    <div class="card-actions">
                        <button class="edit-btn"
                            data-action="edit"
                            data-id="${escapeHTML(item.id)}">
                            ✏️ Edit
                        </button>

                        <button class="status-btn"
                            data-action="status"
                            data-id="${escapeHTML(item.id)}">
                            ${item.status === "Resolved" ? "↩ Reopen" : "✓ Resolve"}
                        </button>

                        <button class="delete-btn"
                            data-action="delete"
                            data-id="${escapeHTML(item.id)}">
                            🗑 Delete
                        </button>
                    </div>
                ` : ""}
            </div>
        </article>`;
    }).join("");
}

// ==========================================
// 11. EDIT REPORT
// ==========================================

function editItem(id) {
    const item = items.find(item => item.id === id);

    if (!item || !currentUser ||
        item.user_id !== currentUser.id) {
        showToast("You can only edit your own reports.");
        return;
    }

    $("editId").value = item.id;
    $("type").value = item.type;
    $("itemName").value = item.name;
    $("category").value = item.category;
    $("date").value = item.date;
    $("location").value = item.location;
    $("contact").value = item.contact;
    $("description").value = item.description;

    currentImage = item.image || "";

    if (currentImage) {
        preview.src = currentImage;
        preview.style.display = "block";
    } else {
        preview.style.display = "none";
    }

    $("formTitle").textContent = "Edit Item Report";
    $("saveBtn").textContent = "Update Report";

    openForm();
}

// ==========================================
// 12. CARD ACTIONS
// ==========================================

container.addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.action;

    const item = items.find(item => item.id === id);
    if (!item) return;

    if (!currentUser || item.user_id !== currentUser.id) {
        showToast("You can manage only your own reports.");
        return;
    }

    if (action === "edit") {
        editItem(id);
    }

    if (action === "status") {
        const updatedItem = {
            ...item,
            status: item.status === "Active" ? "Resolved" : "Active"
        };

        if (await saveOnlineItem(updatedItem, true)) {
            items = items.map(existing =>
                existing.id === id ? updatedItem : existing
            );

            renderItems();
            showToast("Item status updated!");
        }
    }

    if (action === "delete") {
        if (confirm("Are you sure you want to delete this report?")) {
            if (await deleteOnlineItem(id)) {
                items = items.filter(item => item.id !== id);
                renderItems();
                showToast("Report deleted successfully!");
            }
        }
    }
});

// ==========================================
// 13. IMAGE UPLOAD
// ==========================================

imageInput.addEventListener("change", () => {
    const file = imageInput.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        imageInput.value = "";
        showToast("Please select a valid image.");
        return;
    }

    if (file.size > 1024 * 1024) {
        imageInput.value = "";
        showToast("Image must be smaller than 1 MB.");
        return;
    }

    const reader = new FileReader();

    reader.onload = () => {
        currentImage = reader.result;
        preview.src = currentImage;
        preview.style.display = "block";
    };

    reader.onerror = () => showToast("Could not read image.");

    reader.readAsDataURL(file);
});

// ==========================================
// 14. SUBMIT OR UPDATE REPORT
// ==========================================

form.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser) {
        showToast("Please log in before reporting an item.");
        authPanel.scrollIntoView({ behavior: "smooth" });
        return;
    }

    const editId = $("editId").value;

    const existingItem = items.find(item => item.id === editId);

    if (editId &&
        (!existingItem || existingItem.user_id !== currentUser.id)) {
        showToast("You cannot edit another user's report.");
        return;
    }

    const itemData = {
        type: $("type").value,
        name: $("itemName").value.trim(),
        category: $("category").value,
        date: $("date").value,
        location: $("location").value.trim(),
        contact: $("contact").value.trim(),
        description: $("description").value.trim(),
        image: currentImage
    };

    if (Object.values(itemData).some(value => !value && value !== "")) {
        showToast("Please fill in all required fields.");
        return;
    }

    const item = {
        ...(existingItem || {}),
        ...itemData,
        id: editId || (
            crypto.randomUUID
                ? crypto.randomUUID()
                : String(Date.now())
        ),
        status: existingItem ? existingItem.status : "Active",
        createdAt: existingItem ? existingItem.createdAt : Date.now()
    };

    $("saveBtn").disabled = true;
    $("saveBtn").textContent = "Saving...";

    const success = await saveOnlineItem(item, Boolean(editId));

    $("saveBtn").disabled = false;
    $("saveBtn").textContent =
        editId ? "Update Report" : "Submit Report";

    if (!success) return;

    if (editId) {
        items = items.map(existing =>
            existing.id === editId ? item : existing
        );

        showToast("Report updated successfully!");
    } else {
        items.push({
            ...item,
            user_id: currentUser.id
        });

        showToast("Report submitted successfully!");
    }

    closeForm();
    renderItems();
});

// ==========================================
// 15. NAVIGATION AND FILTERS
// ==========================================

$("reportBtn").addEventListener("click", () => {
    if (!currentUser) {
        showToast("Please log in to report an item.");
        authPanel.scrollIntoView({ behavior: "smooth" });
        return;
    }

    resetForm();
    openForm();
});

$("closeForm").addEventListener("click", closeForm);
$("cancelBtn").addEventListener("click", closeForm);

["searchInput", "typeFilter", "categoryFilter", "statusFilter"]
    .forEach(id => {
        $(id).addEventListener(
            id === "searchInput" ? "input" : "change",
            renderItems
        );
    });

// ==========================================
// 16. START APPLICATION
// ==========================================

async function startApplication() {
    const { data, error } = await db.auth.getSession();

    if (error) {
        console.error("Session error:", error);
        showToast("Could not check login session.");
        return;
    }

    currentUser = data.session?.user || null;
    updateAuthUI();
    await loadItems();
}


// ==========================================
// 17. AUTOMATIC REALTIME UPDATES
// ==========================================

const finditChannel = db
    .channel("findit-live-updates")
    .on(
        "postgres_changes",
        {
            event: "*",
            schema: "public",
            table: "items"
        },
        () => {
            loadItems();
        }
    )
    .subscribe();

startApplication();

