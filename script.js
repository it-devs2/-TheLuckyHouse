document.addEventListener('DOMContentLoaded', () => {
    const searchForm = document.getElementById('searchForm');
    const resultSection = document.getElementById('resultSection');
    const resultBody = document.getElementById('resultBody');
    const exportPdfBtn = document.getElementById('exportPdfBtn');
    const btnSubmit = document.getElementById('btnSubmit');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const globalLoader = document.getElementById('globalLoader');

    // Map month names in Thai
    const months = {
        '01': 'มกราคม', '02': 'กุมภาพันธ์', '03': 'มีนาคม', '04': 'เมษายน',
        '05': 'พฤษภาคม', '06': 'มิถุนายน', '07': 'กรกฎาคม', '08': 'สิงหาคม',
        '09': 'กันยายน', '10': 'ตุลาคม', '11': 'พฤศจิกายน', '12': 'ธันวาคม'
    };

    /**
     * DYNAMIC CASCADING DROPDOWN LOGIC
     */
    const subExpenseData = {
        'material': [
            'ค่าวัสดุ-โครงสร้าง', 'ค่าวัสดุ-โครงหลังคา', 'ค่าวัสดุ-งานโรงรถ', // เพิ่ม 3 รายการใหม่
            'ค่าวัสดุ-งานก่อฉาบ', 'ค่าวัสดุ-งานไฟฟ้า', 'ค่าวัสดุ-งานฝ้านอก/ใน',
            'ค่าวัสดุ-งานกระเบื้อง', 'ค่าวัสดุ-งานสี', 'ค่าวัสดุ-งานประตูเหล็ก/รั้วเหล็ก',
            'ค่าวัสดุ-งานสุขภัณฑ์/เคาเตอร์ซิ้ง/ถังดักไขมัน', 'ค่าวัสดุ-งานประตู/บัวพื้น',
            'ค่าวัสดุ-งานระแนงไม้/บ้านเลขที่', 'ค่าวัสดุ-งานกระจก', 'ค่าวัสดุ-งานรั้วก่อฉาบ',
            'ค่าวัสดุ-งานของแถม', 'ค่าวัสดุ-งานรั้วสำเร็จ', 'ค่าวัสดุ-งานต่อเติม'
        ],
        'labor': [
            'ค่าแรง-โครงสร้าง', 'ค่าแรง-โครงหลังคา', 'ค่าแรง-งานโรงรถ',
            'ค่าแรง-งานก่อฉาบ', 'ค่าแรง-งานไฟฟ้า', 'ค่าแรง-งานฝ้านอก/ใน',
            'ค่าแรง-งานกระเบื้อง', 'ค่าแรง-งานสี', 'ค่าแรง-งานประตูเหล็ก/รั้วเหล็ก',
            'ค่าแรง-งานสุขภัณฑ์/เคาเตอร์ซิ้ง/ถังดักไขมัน', 'ค่าแรง-งานประตู/บัวพื้น',
            'ค่าแรง-งานระแนงไม้/บ้านเลขที่', 'ค่าแรง-งานกระจก', 'ค่าแรง-งานรั้วก่อฉาบ',
            'ค่าแรง-งานของแถม', 'ค่าแรง-งานรั้วสำเร็จ', 'ค่าแรง-งานต่อเติม'
        ],
        'common': [
            'ค่าสาธารณูปโภค', 'เงินเดือนพนักงาน - อ้อม', 'เงินเดือนพนักงาน - โฟว์แมน',
            'เงินเดือนพนักงาน', 'ค่าพัฒนาโครงการ', 'ค่าใช้จ่ายเบ็ดเตล็ด'
        ]
    };

    const expenseTypeSelect = document.getElementById('expenseType');
    const subExpenseTypeSelect = document.getElementById('subExpenseType');

    function populateSubExpense(type) {
        subExpenseTypeSelect.innerHTML = '';

        // Default placeholder (unselected state)
        const defaultOpt = document.createElement('option');
        defaultOpt.value = '';
        defaultOpt.textContent = '--- เลือกรายการย่อย ---';
        defaultOpt.disabled = true;
        defaultOpt.selected = true;
        subExpenseTypeSelect.appendChild(defaultOpt);

        // Add 'all' option at the TOP (ขึ้นบนเสมอ)
        const allOpt = document.createElement('option');
        allOpt.value = 'all';
        allOpt.textContent = 'รวมรายการย่อย (ทั้งหมด)';
        subExpenseTypeSelect.appendChild(allOpt);

        if (type === 'all' || !type) {
            // Load all with optgroups
            const groups = [
                { label: 'หมวดค่าวัสดุ', key: 'material' },
                { label: 'หมวดค่าแรง', key: 'labor' },
                { label: 'หมวดอื่นๆ', key: 'common' }
            ];
            groups.forEach(g => {
                const optgroup = document.createElement('optgroup');
                optgroup.label = g.label;
                subExpenseData[g.key].forEach(item => {
                    const opt = document.createElement('option');
                    opt.value = opt.textContent = item;
                    optgroup.appendChild(opt);
                });
                subExpenseTypeSelect.appendChild(optgroup);
            });
        } else {
            // Load only specific ones for the chosen major category
            const items = subExpenseData[type] || [];
            items.forEach(item => {
                const opt = document.createElement('option');
                opt.value = opt.textContent = item;
                subExpenseTypeSelect.appendChild(opt);
            });
        }
    }

    expenseTypeSelect.addEventListener('change', (e) => populateSubExpense(e.target.value));

    // Initialize the dropdown on page load
    populateSubExpense('all');

    /**
     * Google Sheets API Endpoint
     */
    const GOOGLE_SHEET_API = "https://script.google.com/macros/s/AKfycbwtrUpWMquKAjPgqopqrWmZmTJBSlWD9m3H9gyUO8cB0qMmj7OiVCg7YWl95VsDeoGpdw/exec";

    searchForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const houseCodeRaw = document.getElementById('houseCode').value;
        const houseCodeQuery = houseCodeRaw === 'all' ? '' : houseCodeRaw; // แปลงค่าเป็นว่างเพื่อไม่ให้ติด Filter รหัสบ้าน
        const displayHouseCode = houseCodeRaw === 'all' ? 'รวมทั้งหมด' : houseCodeRaw;

        const monthNumRaw = document.getElementById('month').value;
        const monthNum = monthNumRaw === 'all' ? '' : monthNumRaw;
        const displayMonth = monthNumRaw === 'all' ? 'รวมทุกเดือน' : months[monthNumRaw];

        const yearRaw = document.getElementById('year').value;
        const yearQuery = yearRaw === 'all' ? '' : yearRaw;
        const displayYear = yearRaw === 'all' ? 'รวมทุกปี' : yearRaw;
        
        const expenseType = document.getElementById('expenseType').value;
        // ใช้งานออโต้อัปเดทตัวเลือกรายการย่อย
        const subExpenseType = document.getElementById('subExpenseType').value;

        // Start Fullscreen Loading Animation
        globalLoader.classList.add('show');

        // Wait briefly for animation to settle before heavy payload fetch
        await new Promise(r => setTimeout(r, 400));

        try {
            let dataList = [];

            if (GOOGLE_SHEET_API) {
                // Real Fetch
                const url = new URL(GOOGLE_SHEET_API);
                url.searchParams.append("houseCode", houseCodeQuery);
                url.searchParams.append("month", monthNum);
                url.searchParams.append("year", yearQuery);
                url.searchParams.append("type", "all"); // ดึงข้อมูลทุกประเภทมาทั้งหมดก่อน

                const response = await fetch(url);
                const rawData = await response.json();

                // Client-side filtering
                dataList = rawData.filter(item => {
                    // 1. Filter by Expense Type (Old logic)
                    let matchType = true;
                    if (expenseType !== 'all') {
                        if (expenseType === 'common') matchType = item.type.includes('ส่วนกลาง');
                        else if (expenseType === 'labor') matchType = item.type.includes('ค่าแรง') || item.type.includes('เงินเดือน');
                        else if (expenseType === 'material') matchType = item.type.includes('วัสดุ') || item.type.includes('อุปกรณ์');
                    }

                    // 2. Filter by Sub Expense Type (New logic)
                    let matchSubType = true;
                    if (subExpenseType !== 'all') {
                        // Assumption: The new exact string categories are provided in item.subType or item.type 
                        // Because we haven't updated the API yet to return subType, we'll check against item.type or item.description as fallback 
                        matchSubType = item.subType === subExpenseType || item.type === subExpenseType || item.description.includes(subExpenseType);
                    }

                    return matchType && matchSubType;
                });
            } else {
                // Luxury Mock Fetch
                await new Promise(resolve => setTimeout(resolve, 800)); // Smooth delay
                dataList = generateLuxuryMockData(expenseType, months[monthNumRaw], yearRaw);
            }

            // Render details
            renderData(dataList, displayHouseCode, displayMonth, displayYear);

            // Show modal popup
            resultSection.style.display = 'flex';

        } catch (error) {
            console.error(error);
            alert("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
        } finally {
            // Hide Fullscreen Loading Animation
            globalLoader.classList.remove('show');
        }
    });

    // Close Modal Logic
    closeModalBtn.addEventListener('click', () => {
        resultSection.style.display = 'none';
    });

    // Close on clicking outside the modal content
    resultSection.addEventListener('click', (e) => {
        if (e.target === resultSection) {
            resultSection.style.display = 'none';
        }
    });

    function renderData(data, houseCode, monthTxt, year) {
        document.getElementById('resHouseCode').innerText = houseCode;
        document.getElementById('resMonthYear').innerText = `${monthTxt} ${year}`;

        resultBody.innerHTML = '';
        let total = 0;

        if (data.length === 0) {
            const emptyRow = document.createElement('tr');
            emptyRow.innerHTML = `<td colspan="4" style="text-align: center; color: #888; padding: 2.5rem; font-style: italic;">-- ไม่มีบันทึกรายการในรอบเดือนนี้ --</td>`;
            resultBody.appendChild(emptyRow);
            document.getElementById('totalAmount').innerText = "0.00";
            return;
        }

        data.forEach(item => {
            total += item.amount;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="font-family: 'Outfit', sans-serif;">${item.date}</td>
                <td style="font-weight: 500;">${item.description}</td>
                <td><span class="badge">${getLuxuryCategory(item.type)}</span></td>
                <td class="text-right" style="font-family: 'Outfit', sans-serif; font-weight: 500;">
                    ${item.amount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                </td>
            `;
            resultBody.appendChild(tr);
        });

        // Set Total
        document.getElementById('totalAmount').innerText = total.toLocaleString('th-TH', { minimumFractionDigits: 2 });
    }

    function getLuxuryCategory(type) {
        const specs = {
            'labor': 'LABOR / ค่าแรง',
            'material': 'MATERIAL / ค่าวัสดุ',
            'common': 'FACILITY / ส่วนกลาง'
        };
        return specs[type] || type;
    }

    const printBtn = document.getElementById('printBtn');
    const saveBtn = document.getElementById('saveBtn');

    // 1. PRINT (Best for Thai Fonts)
    printBtn.addEventListener('click', () => {
        window.print();
    });

    // 2. SAVE PDF DOWLOAD (html2pdf)
    saveBtn.addEventListener('click', () => {
        const element = document.getElementById('pdfContainer');
        const modalContent = document.querySelector('.modal-content');
        const resultSection = document.getElementById('resultSection');
        
        const houseCode = document.getElementById('resHouseCode').innerText;
        const monthYearTxt = document.getElementById('resMonthYear').innerText;

        const opt = {
            margin: 15,
            filename: `TheLuckyHouse_Statement_${houseCode}_${monthYearTxt.replace(/\s+/g, '_')}.pdf`,
            image: { type: 'jpeg', quality: 1.0 },
            html2canvas: { scale: 3, useCORS: true, scrollY: 0 },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        const originalText = saveBtn.innerHTML;
        saveBtn.innerHTML = '<i class="ri-loader-4-line" style="animation: spin 1s linear infinite;"></i> กำลังบันทึก...';
        saveBtn.style.pointerEvents = 'none';

        // 1) BREAK CONSTRAINTS SO CANVAS CAN READ FULL HEIGHT
        const oldModalHeight = modalContent.style.maxHeight;
        const oldModalOverflow = modalContent.style.overflowY;
        const oldSectionAlign = resultSection.style.alignItems;
        
        modalContent.style.maxHeight = 'none';
        modalContent.style.overflowY = 'visible';
        resultSection.style.alignItems = 'flex-start'; 

        // Scroll to top
        resultSection.scrollTop = 0;
        modalContent.scrollTop = 0;

        setTimeout(() => {
            html2pdf().set(opt).from(element).save().then(() => {
                // 2) RESTORE CONSTRAINTS
                modalContent.style.maxHeight = oldModalHeight;
                modalContent.style.overflowY = oldModalOverflow;
                resultSection.style.alignItems = oldSectionAlign;
                
                saveBtn.innerHTML = originalText;
                saveBtn.style.pointerEvents = 'auto';
            }).catch(err => {
                console.error("PDF Export Error: ", err);
                alert("เกิดข้อผิดพลาดในการโหลด PDF");
                
                modalContent.style.maxHeight = oldModalHeight;
                modalContent.style.overflowY = oldModalOverflow;
                resultSection.style.alignItems = oldSectionAlign;
                
                saveBtn.innerHTML = originalText;
                saveBtn.style.pointerEvents = 'auto';
            });
        }, 300); // Give browser time to repaint full height DOM
    });

    /**
     * MOCK DATA GENERATOR (LUXURY EDITION)
     */
    function generateLuxuryMockData(filterType, monthTxt, year) {
        const types = ['labor', 'material', 'common'];
        const descriptions = {
            'labor': [
                'ค่าช่างผู้เชี่ยวชาญตรวจสอบระบบไฟ (Specialist Labor)',
                'ค่าแรงทีมซ่อมแซมน้ำพุหน้าคฤหาสน์ (Fountain Maint.)',
                'ค่าแรงเจ้าหน้าที่ทำความสะอาดสระว่ายน้ำ (Pool Service)'
            ],
            'material': [
                'วัสดุตกแต่งภูมิทัศน์และพันธุ์ไม้นำเข้า (Premium Flora)',
                'โคมไฟระย้าคริสตัลโถงกลาง (Crystal Chandelier Parts)',
                'น้ำยาเคลือบเงาหินอ่อนเกรดนำเข้า (Marble Polish)'
            ],
            'common': [
                'ค่าบำรุงรักษาสโมสรและคลับเฮาส์ (Clubhouse Fee)',
                'ค่าบริการเจ้าหน้าที่รักษาความปลอดภัย VIP (VIP Security)',
                'ค่าบำรุงรักษาสวนสไตล์อังกฤษ (English Garden Maint.)'
            ]
        };

        let mockData = [];
        const itemsCount = Math.floor(Math.random() * 4) + 2;

        for (let i = 0; i < itemsCount; i++) {
            const type = filterType === 'all' ? types[Math.floor(Math.random() * types.length)] : filterType;
            if (!type) continue;

            const arr = descriptions[type];
            const desc = arr[Math.floor(Math.random() * arr.length)];
            const dStr = Math.floor(Math.random() * 28) + 1;
            // Get Month Number mapping back (rough mock)
            let mNum = "01";
            for (let key in months) { if (months[key] === monthTxt) mNum = key; }

            const dateStr = `${dStr.toString().padStart(2, '0')}/${mNum}/${year}`;

            let amt = 0;
            // Luxury prices
            if (type === 'common') {
                amt = [15000, 25000, 30000][Math.floor(Math.random() * 3)];
            } else if (type === 'labor') {
                amt = Math.floor(Math.random() * 50) * 500 + 4500;
            } else {
                amt = Math.floor(Math.random() * 50) * 1000 + 12000;
            }

            mockData.push({ date: dateStr, description: desc, type, amount: amt });
        }

        return mockData.sort((a, b) => parseInt(a.date.split('/')[0]) - parseInt(b.date.split('/')[0]));
    }

    /* ----------------------------------------------------
       CUSTOM LUXURY SELECT DROPDOWN LOGIC
       ---------------------------------------------------- */
    document.querySelectorAll('.select-box select').forEach(select => {
        select.style.display = 'none'; // Hide native select
        const wrapper = document.createElement('div');
        wrapper.className = 'custom-select-wrapper';
        
        const trigger = document.createElement('div');
        trigger.className = 'custom-select-trigger';
        const textSpan = document.createElement('span');
        textSpan.className = 'custom-select-text';
        textSpan.textContent = select.options[select.selectedIndex]?.textContent || '';
        const arrow = document.createElement('i');
        arrow.className = 'ri-arrow-down-s-line';
        trigger.appendChild(textSpan);
        trigger.appendChild(arrow);
        
        const optionsContainer = document.createElement('div');
        optionsContainer.className = 'custom-options';
        
        function buildOptions() {
            optionsContainer.innerHTML = '';
            Array.from(select.options).forEach((opt) => {
                const optionDiv = document.createElement('div');
                optionDiv.className = 'custom-option' + (opt.selected ? ' selected' : '');
                optionDiv.textContent = opt.textContent;
                optionDiv.dataset.value = opt.value;
                
                optionDiv.addEventListener('click', (e) => {
                    e.stopPropagation();
                    textSpan.textContent = opt.textContent;
                    select.value = opt.value;
                    optionsContainer.querySelectorAll('.custom-option').forEach(o => o.classList.remove('selected'));
                    optionDiv.classList.add('selected');
                    wrapper.classList.remove('open');
                    select.dispatchEvent(new Event('change'));
                });
                optionsContainer.appendChild(optionDiv);
            });
        }
        
        buildOptions();
        wrapper.appendChild(trigger);
        wrapper.appendChild(optionsContainer);
        select.parentNode.insertBefore(wrapper, select.nextSibling);
        
        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            document.querySelectorAll('.custom-select-wrapper').forEach(w => {
                if (w !== wrapper) w.classList.remove('open');
            });
            wrapper.classList.toggle('open');
        });
        
        // Auto-rebuild custom options when original options change dynamically
        const observer = new MutationObserver(() => {
            buildOptions();
            textSpan.textContent = select.options[select.selectedIndex]?.textContent || '';
        });
        observer.observe(select, { childList: true });
        
        // Ensure manual value changes via other scripts visually update custom text
        select.addEventListener('change', () => {
            textSpan.textContent = select.options[select.selectedIndex]?.textContent || '';
            optionsContainer.querySelectorAll('.custom-option').forEach(o => {
                o.classList.toggle('selected', o.dataset.value === select.value);
            });
        });
    });

    document.addEventListener('click', () => {
        document.querySelectorAll('.custom-select-wrapper').forEach(w => w.classList.remove('open'));
    });

});
