
// ==========================================
// FINDIT - SHARED LOST & FOUND APPLICATION
// ==========================================

// 1. SUPABASE CONNECTION
const SUPABASE_URL = "https://yprdrkivorueanbcxaac.supabase.co";

// Paste your Supabase Publishable key between the quotes.
const SUPABASE_KEY = "sb_publishable_1m-lxaJ62njW89Tofh_c3Q_8xPA5BsK";

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

let items = [];
let currentImage = "";
let toastTimer;

const $ = id => document.getElementById(id);

const form = $("itemForm");
const reportSection = $("reportSection");
const imageInput = $("image");
const preview = $("imagePreview");
const container = $("itemsContainer");

// ==========================================
// BASIC FUNCTIONS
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
// LOAD REPORTS FROM SUPABASE
// ==========================================

async function loadItems() {
    showToast("Loading shared reports...");

    try {
        const { data, error } = await db
            .from("items")
            .select("id, data");

        if (error) throw error;

        // Import old local reports only if the online
        // database is empty.
        if (data.length === 0) {
            const oldItems = JSON.parse(
                localStorage.getItem("finditOnlineItems") || "[]"
            );

            if (oldItems.length > 0) {
                const { error: importError } = await db
                    .from("items")
                    .insert(
                        oldItems.map(item => ({
                            id: String(item.id),
                            data: item
                        }))
                    );

                if (importError) throw importError;

                localStorage.removeItem("finditOnlineItems");

                showToast("Previous reports imported!");
                
                return await loadItems();
            }
        }

        items = data.map(row => ({
            ...row.data,
            id: row.id
        }));

        renderItems();
        showToast("Shared reports loaded!");

    } catch (error) {
        console.error("Loading error:", error);
        showToast("Could not load reports. Check connection and settings.");
    }
}

// ==========================================
// SAVE OR UPDATE ONLINE REPORT
// ==========================================

async function saveOnlineItem(item, isEditing) {
    try {
        let result;

        if (isEditing) {
            result = await db
                .from("items")
                .update({ data: item })
                .eq("id", String(item.id));
        } else {
            result = await db
                .from("items")
                .insert({
                    id: String(item.id),
                    data: item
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
// DELETE ONLINE REPORT
// ==========================================

async function deleteOnlineItem(id) {
    try {
        const { error } = await db
            .from("items")
            .delete()
            .eq("id", String(id));

        if (error) throw error;

        return true;

    } catch (error) {
        console.error("Delete error:", error);
        showToast("Could not delete report online.");
        return false;
    }
}

// ==========================================
// DASHBOARD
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
// FORM FUNCTIONS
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
// DISPLAY REPORTS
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
    }).sort((a, b) => Number(b.createdAt) - Number(a.createdAt));

    if (!filtered.length) {
        container.innerHTML = `
            <div class="empty">
                <span>🔍</span>
                <h3>No items found</h3>
                <p>Try another search or report a new item.</p>
            </div>`;
        return;
    }

    container.innerHTML = filtered.map(item => `
        <article class="item-card">
            ${item.image
                ? `<img class="item-image" src="${item.image}" alt="Reported item">`
                : `<div class="no-image">📦</div>`
            }

            <div class="item-content">
                <div class="item-top">
                    <span class="tag ${item.type.toLowerCase()}">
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
            </div>
        </article>
    `).join("");
}

// ==========================================
// EDIT REPORT
// ==========================================

function editItem(id) {
    const item = items.find(item => item.id === id);
    if (!item) return;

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
// CARD ACTIONS
// ==========================================

container.addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.action;

    const item = items.find(item => item.id === id);
    if (!item) return;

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
// IMAGE UPLOAD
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
// SUBMIT OR UPDATE REPORT
// ==========================================

form.addEventListener("submit", async event => {
    event.preventDefault();

    const editId = $("editId").value;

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

    const existingItem = items.find(item => item.id === editId);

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
    $("saveBtn").textContent = editId ? "Update Report" : "Submit Report";

    if (!success) return;

    if (editId) {
        items = items.map(existing =>
            existing.id === editId ? item : existing
        );

        showToast("Report updated successfully!");
    } else {
        items.push(item);
        showToast("Report submitted successfully!");
    }

    closeForm();
    renderItems();
});

// ==========================================
// NAVIGATION AND FILTERS
// ==========================================

$("reportBtn").addEventListener("click", () => {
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
// START APPLICATION
// ==========================================

loadItems();
