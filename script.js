
const STORAGE_KEY = "findit_items";

let items = JSON.parse(localStorage.getItem("finditOnlineItems") || "[]");
let currentImage = "";
let toastTimer;

const $ = id => document.getElementById(id);

const form = $("itemForm");
const reportSection = $("reportSection");
const imageInput = $("image");
const preview = $("imagePreview");
const container = $("itemsContainer");

function saveData() {
    localStorage.setItem("finditOnlineItems", JSON.stringify(items));
}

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

function updateDashboard() {
    $("totalCount").textContent = items.length;
    $("lostCount").textContent =
        items.filter(item => item.type === "Lost" && item.status === "Active").length;
    $("foundCount").textContent =
        items.filter(item => item.type === "Found" && item.status === "Active").length;
    $("resolvedCount").textContent =
        items.filter(item => item.status === "Resolved").length;
}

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

function renderItems() {
    updateDashboard();

    const search = $("searchInput").value.toLowerCase().trim();
    const type = $("typeFilter").value;
    const category = $("categoryFilter").value;
    const status = $("statusFilter").value;

    const filtered = items.filter(item => {
        const text = [
            item.name, item.category, item.location,
            item.description, item.type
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
    }).sort((a, b) => b.createdAt - a.createdAt);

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
                <p class="description">${escapeHTML(item.description)}</p>

                <div class="item-details">
                    <div>📁 ${escapeHTML(item.category)}</div>
                    <div>📍 ${escapeHTML(item.location)}</div>
                    <div>📅 ${escapeHTML(item.date)}</div>
                    <div class="contact">📞 ${escapeHTML(item.contact)}</div>
                </div>

                <div class="card-actions">
                    <button class="edit-btn" data-action="edit"
                        data-id="${escapeHTML(item.id)}">✏️ Edit</button>

                    <button class="status-btn" data-action="status"
                        data-id="${escapeHTML(item.id)}">
                        ${item.status === "Resolved" ? "↩ Reopen" : "✓ Resolve"}
                    </button>

                    <button class="delete-btn" data-action="delete"
                        data-id="${escapeHTML(item.id)}">🗑 Delete</button>
                </div>
            </div>
        </article>
    `).join("");
}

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

container.addEventListener("click", event => {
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
        item.status = item.status === "Active" ? "Resolved" : "Active";
        saveData();
        renderItems();
        showToast("Item status updated successfully!");
    }

    if (action === "delete") {
        if (confirm("Are you sure you want to delete this report?")) {
            items = items.filter(item => item.id !== id);
            saveData();
            renderItems();
            showToast("Report deleted successfully!");
        }
    }
});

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

form.addEventListener("submit", event => {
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

    if (editId) {
        const index = items.findIndex(item => item.id === editId);

        if (index !== -1) {
            items[index] = {
                ...items[index],
                ...itemData
            };
        }

        showToast("Report updated successfully!");
    } else {
        items.push({
            id: crypto.randomUUID
                ? crypto.randomUUID()
                : String(Date.now()),
            ...itemData,
            status: "Active",
            createdAt: Date.now()
        });

        showToast("Report submitted successfully!");
    }

    try {
        saveData();
        closeForm();
        renderItems();
    } catch (error) {
        showToast("Storage is full. Try a smaller image.");
    }
});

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

renderItems();
