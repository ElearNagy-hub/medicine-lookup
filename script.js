/**
 * Dr.Atef Medicine Lookup App 2.0
 * Core Logic - Search, Autocomplete, Theme Toggle
 */

// --- Constants & State ---
const CSV_FILE = 'Book1.csv';
const DEBOUNCE_DELAY = 200;
const MAX_SUGGESTIONS = 10;

let MEDICINES = [];
let selectedSuggestionIndex = -1;

// --- Elements ---
const searchInput = document.getElementById('search-input');
const autocompleteList = document.getElementById('autocomplete-list');
const resultContainer = document.getElementById('result-container');
const resultTitle = document.getElementById('result-title');
const resultType = document.getElementById('result-type');
const medicineCountDisplay = document.getElementById('medicine-count');
const themeToggle = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');
const clearBtn = document.getElementById('clear-btn');
const fileInput = document.getElementById('file-input');
const fallbackContainer = document.getElementById('fallback-container');
const loadFileBtn = document.getElementById('load-file-btn');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    initLucide();
    loadTheme();
    loadMedicines();
    setupEventListeners();
});

// Initialize Lucide Icons
function initLucide() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

// Load Theme from LocalStorage
function loadTheme() {
    const isDark = localStorage.getItem('dark-mode') === 'true';
    if (isDark) {
        document.body.classList.add('dark-mode');
        themeIcon.setAttribute('data-lucide', 'sun');
    } else {
        themeIcon.setAttribute('data-lucide', 'moon');
    }
    initLucide();
}

// Toggle Theme
themeToggle.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem('dark-mode', isDark);
    themeIcon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
    initLucide();
});

// Load and Parse CSV
async function loadMedicines() {
    try {
        const response = await fetch(CSV_FILE);
        if (!response.ok) throw new Error('Could not load CSV file');

        const csvText = await response.text();

        Papa.parse(csvText, {
            header: true,
            skipEmptyLines: true,
            dynamicTyping: false,
            complete: (results) => {
                MEDICINES = results.data
                    .filter(row => row.title && row.title.trim() !== "")
                    .map(row => ({
                        title: row.title.trim(),
                        type: row.type ? row.type.trim() : 'غير معروف'
                    }));

                medicineCountDisplay.textContent = `عدد الأدوية المتاحة: ${MEDICINES.length}`;
                fallbackContainer.style.display = 'none';
            },
            error: (err) => {
                console.error("CSV Parsing Error:", err);
                showFallback("خطأ في قراءة ملف CSV. تأكد من صحة الملف.");
            }
        });
    } catch (error) {
        console.error("Fetch Error:", error);
        showFallback("لا يمكن تحميل الملف تلقائياً بسبب قيود الأمان في المتصفح. يرجى اختيار ملف Book1.csv يدوياً.");
    }
}

function showFallback(message) {
    medicineCountDisplay.textContent = message;
    fallbackContainer.style.display = 'block';
}

function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;

    Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
            MEDICINES = results.data
                .filter(row => row.title && row.title.trim() !== "")
                .map(row => ({
                    title: row.title.trim(),
                    type: row.type ? row.type.trim() : 'غير معروف'
                }));

            medicineCountDisplay.textContent = `تم تحميل ${MEDICINES.length} دواء بنجاح.`;
            fallbackContainer.style.display = 'none';
        },
        error: (err) => {
            alert("حدث خطأ أثناء قراءة الملف.");
        }
    });
}

// --- Event Listeners ---
function setupEventListeners() {
    let debounceTimer;

    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        clearBtn.classList.toggle('active', query.length > 0);

        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            handleSearch(query);
        }, DEBOUNCE_DELAY);
    });

    // Keyboard Navigation
    searchInput.addEventListener('keydown', (e) => {
        const items = autocompleteList.querySelectorAll('.autocomplete-item');

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            selectedSuggestionIndex = Math.min(selectedSuggestionIndex + 1, items.length - 1);
            updateSelection(items);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            selectedSuggestionIndex = Math.max(selectedSuggestionIndex - 1, -1);
            updateSelection(items);
        } else if (e.key === 'Enter') {
            if (selectedSuggestionIndex > -1 && items[selectedSuggestionIndex]) {
                items[selectedSuggestionIndex].click();
            } else if (searchInput.value.trim() !== "") {
                const query = searchInput.value.trim().toLowerCase();
                const match = MEDICINES.find(m => m.title.toLowerCase() === query);
                if (match) showResult(match);
                else handleNotFound();
                hideAutocomplete();
            }
        }
    });

    clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearBtn.classList.remove('active');
        hideAutocomplete();
        hideResult();
        searchInput.focus();
    });

    // Click outside to close
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
            hideAutocomplete();
        }
    });

    // Manual File Load
    loadFileBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', handleFileSelect);
}

// --- Logic ---

function handleSearch(query) {
    if (!query) {
        hideAutocomplete();
        return;
    }

    const filtered = MEDICINES.filter(m =>
        m.title.toLowerCase().includes(query.toLowerCase())
    ).slice(0, MAX_SUGGESTIONS);

    if (filtered.length > 0) {
        renderAutocomplete(filtered, query);
    } else {
        hideAutocomplete();
    }
}

function renderAutocomplete(items, query) {
    autocompleteList.innerHTML = '';
    selectedSuggestionIndex = -1;

    items.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'autocomplete-item';

        // Highlight logic
        const regex = new RegExp(`(${query})`, 'gi');
        const highlightedTitle = item.title.replace(regex, '<span class="highlight">$1</span>');

        div.innerHTML = `
            <span class="title">${highlightedTitle}</span>
            <span class="type-indicator" style="font-size: 0.7rem; opacity: 0.6;">${item.type}</span>
        `;

        div.addEventListener('click', () => {
            searchInput.value = item.title;
            showResult(item);
            hideAutocomplete();
        });

        autocompleteList.appendChild(div);
    });

    autocompleteList.style.display = 'block';
}

function updateSelection(items) {
    items.forEach((item, index) => {
        item.classList.toggle('selected', index === selectedSuggestionIndex);
        if (index === selectedSuggestionIndex) {
            item.scrollIntoView({ block: 'nearest' });
        }
    });
}

function showResult(medicine) {
    resultTitle.textContent = medicine.title;
    resultType.textContent = medicine.type;

    // Reset classes
    resultType.className = 'result-type';

    // Apply category styles
    const type = medicine.type.toLowerCase();
    if (type.includes('مستورد')) {
        resultType.classList.add('type-imported');
    } else if (type.includes('محلي')) {
        resultType.classList.add('type-local');
    } else if (type.includes('تركيبه')) {
        resultType.classList.add('type-compound');
    } else if (type.includes('نت')) {
        resultType.classList.add('type-special');
    } else {
        resultType.classList.add('type-not-found');
    }

    resultContainer.style.display = 'block';
}

function handleNotFound() {
    resultTitle.textContent = "غير متوفر";
    resultType.textContent = "غير موجود في قاعدة البيانات";
    resultType.className = 'result-type type-not-found';
    resultContainer.style.display = 'block';
}

function hideAutocomplete() {
    autocompleteList.style.display = 'none';
    selectedSuggestionIndex = -1;
}

function hideResult() {
    resultContainer.style.display = 'none';
}
