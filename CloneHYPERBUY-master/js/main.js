const USER_API_BASE_URL     = 'http://192.168.110.226:8080/user';
const PRODUCT_API_BASE_URL  = 'http://192.168.110.226:8081/api/v1';
const PRODUCT_IMAGE_BASE_URL = 'http://192.168.110.226:8081';
const CART_API_BASE_URL     = 'http://192.168.110.226:8082/api/v1/carts';
const ORDER_API_BASE_URL    = 'http://192.168.110.226:8083/api/v1';
const PAYMENT_API_BASE_URL  = 'http://192.168.110.226:8084/';
const NOTIFICATION_API_BASE_URL = 'http://192.168.110.226:8085';
const VOUCHER_API_BASE_URL = 'http://192.168.110.226:8089/voucher';
let categoryMap = new Map();
// Khai báo các biến global cho sidebar để hàm closeSidebar có thể truy cập
let categorySidebarGlobal, sidebarOverlayGlobal, closeSidebarButtonInternalGlobal;

// Hàm tiện ích để gọi API
async function callApi(baseUrl, endpoint, method = 'GET', body = null, requiresAuth = false, isFormData = false, additionalHeaders = {}) { // Thêm additionalHeaders
    const headers = { ...additionalHeaders }; // Khởi tạo headers với additionalHeaders
    const token = localStorage.getItem('authToken'); // Đảm bảo key 'authToken' là đúng

    if (requiresAuth && token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    // Chỉ đặt Content-Type nếu không phải FormData, body là object, và chưa được đặt trong additionalHeaders
    if (!isFormData && (method === 'POST' || method === 'PUT' || method === 'PATCH') && body && typeof body === 'object') {
        if (!headers['Content-Type']) { // Không ghi đè nếu Content-Type đã có trong additionalHeaders
            headers['Content-Type'] = 'application/json';
        }
    }
    // Nếu isFormData, trình duyệt sẽ tự đặt Content-Type (multipart/form-data)

    const config = { method, headers };
    if (body) {
        // Nếu là FormData hoặc không phải object, gửi body trực tiếp
        // Nếu là object và không phải FormData, chuyển thành JSON string
        config.body = (isFormData || typeof body !== 'object') ? body : JSON.stringify(body);
    }

    try {
        const response = await fetch(`${baseUrl}${endpoint}`, config);
        const responseContentType = response.headers.get('content-type');
        let data = null;

        if (response.status === 204) { // No Content
            return { ok: response.ok, status: response.status, data: null };
        }

        if (responseContentType?.includes('application/json')) {
            data = await response.json();
        } else {
            const textData = await response.text();
            try {
                // Cố gắng parse textData thành JSON, phòng trường hợp server trả về JSON nhưng Content-Type sai
                data = JSON.parse(textData);
            } catch (e) {
                // Nếu không parse được, trả về textData như một phần của message
                // Hoặc nếu textData rỗng (ví dụ lỗi 500 không có body), thì dùng thông báo mặc định
                data = { message: textData || `Lỗi từ server với mã trạng thái ${response.status}` };
            }
        }
        return { ok: response.ok, status: response.status, data: data };
    } catch (error) {
        console.error(`Lỗi gọi API ${method} ${baseUrl}${endpoint}:`, error);
        return { ok: false, status: 0, data: null, error: error.message || 'Lỗi mạng hoặc không thể kết nối.' };
    }
}

function saveToken(token) { localStorage.setItem('authToken', token); }
function getToken() { return localStorage.getItem('authToken'); }
function clearToken() { localStorage.removeItem('authToken'); localStorage.removeItem('userRole'); }
function isLoggedIn() { return !!getToken(); }
function getUserRole() { return localStorage.getItem('userRole'); }

function updateNav() {
    const loggedIn = isLoggedIn();
    const userRole = getUserRole(); // Lấy vai trò 1 lần
    const isAdmin = userRole === 'ADMIN';
    const isSeller = userRole === 'SELLER';

    const navLogin = document.getElementById('nav-login');
    const navRegister = document.getElementById('nav-register');
    const navProfile = document.getElementById('nav-profile');
    const navLogout = document.getElementById('nav-logout');
    const navMyOrders = document.getElementById('nav-my-orders');
    const navNotificationBell = document.getElementById('nav-notification-bell');
    const navAddProduct = document.getElementById('nav-add-product');
    const navAdminDashboard = document.getElementById('nav-admin-dashboard');

    if(navLogin) navLogin.style.display = loggedIn ? 'none' : 'block';
    if(navRegister) navRegister.style.display = loggedIn ? 'none' : 'block';
    if(navProfile) navProfile.style.display = loggedIn ? 'block' : 'none';
    if(navLogout) navLogout.style.display = loggedIn ? 'block' : 'none';
    if(navMyOrders) navMyOrders.style.display = loggedIn ? 'block' : 'none';

    // *** SỬA ĐỔI Ở ĐÂY ***
    // Hiển thị Thêm SP cho Admin hoặc Seller
    if(navAddProduct) navAddProduct.style.display = loggedIn && (isAdmin || isSeller) ? 'block' : 'none';
    // *** KẾT THÚC SỬA ĐỔI ***

    if(navAdminDashboard) navAdminDashboard.style.display = loggedIn && isAdmin ? 'block' : 'none';
    if(navNotificationBell) navNotificationBell.style.display = loggedIn ? 'inline-block' : 'none';
}

async function initializeCart() {
    if (!isLoggedIn()) return false;
    const result = await callApi(CART_API_BASE_URL, '/init', 'POST', '1', true);
    if (result.ok) {
        await fetchCartData();
        return true;
    } else {
        console.error(`initializeCart: Lỗi gọi API /init. Status: ${result.status}`, result.data || result.error);
        return false;
    }
}
async function handleRegister(event) {
    event.preventDefault();
    const form = event.target;
    const data = { username: form.username.value, password: form.password.value, name: form.name.value, email: form.email.value, dob: form.dob.value };
    const msgEls = { success: document.getElementById('register-success-message'), error: document.getElementById('register-error-message') };
    Object.values(msgEls).forEach(el => { if(el) {el.style.display='none'; el.textContent='';} });
    const result = await callApi(USER_API_BASE_URL, '/users/register', 'POST', data);
    if (result.ok && result.data?.code === 1000) {
        if(msgEls.success) {msgEls.success.textContent = 'Đăng ký thành công! Bạn có thể đăng nhập.'; msgEls.success.style.display = 'block';}
        form.reset();
    } else {
        if(msgEls.error) {msgEls.error.textContent = `Lỗi: ${result.data?.message || result.error || 'Đăng ký thất bại.'}`; msgEls.error.style.display = 'block';}
    }
}

async function handleLogin(event) {
    event.preventDefault();
    const form = event.target;
    const errorMsgEl = document.getElementById('login-error-message');
    if (errorMsgEl) { errorMsgEl.style.display = 'none'; errorMsgEl.textContent = ''; }

    const result = await callApi(USER_API_BASE_URL, '/auth/signin', 'POST', { username: form.username.value, password: form.password.value });

    if (result.ok && result.data?.result?.token) {
        saveToken(result.data.result.token);
        await loadProfileData();
        
        // *** THÊM DÒNG NÀY ***
        await fetchAndStoreMyStoreId(); // Lấy và lưu storeId
        // *** KẾT THÚC THÊM ***

        updateNav();
        await fetchCartData();
        await fetchMyNotifications();


        const userRole = getUserRole();
        if (userRole === 'ADMIN') {
            window.location.href = 'admin.html';
        } else {
            window.location.href = 'profile.html';
        }
    } else {
        if (errorMsgEl) { 
            errorMsgEl.textContent = `Lỗi: ${result.data?.message || result.error || 'Đăng nhập thất bại.'}`; 
            errorMsgEl.style.display = 'block'; 
        }
    }
}
async function handleLogout() {
    if (getToken()) {
        try { await callApi(USER_API_BASE_URL, '/auth/logout', 'POST', { token: getToken() }, true); }
        catch (error) { console.error("Lỗi API đăng xuất:", error); }
    }
    clearToken();
    updateNav();
    updateCartUI(null);
    updateNotificationUI(null);
    window.location.href = 'login.html';
}
async function loadProfileData() {
    if (!isLoggedIn()) {
        clearToken(); 
        return null;
    }
    const result = await callApi(USER_API_BASE_URL, '/users/myInfo', 'GET', null, true);
    if (result.ok && result.data?.result) {
        const user = result.data.result;
        let userRole = 'USER';
        if (user.role?.some(r => r.name?.toUpperCase() === 'ADMIN')) userRole = 'ADMIN';
        else if (user.role?.some(r => r.name?.toUpperCase() === 'SELLER')) userRole = 'SELLER';
        localStorage.setItem('userRole', userRole);

        if (user.id) {
            localStorage.setItem('currentUserId', user.id);
        } else {
            localStorage.removeItem('currentUserId');
        }
        // LƯU sellerRequestStatus TỪ API NẾU CÓ
        if (typeof user.sellerRequestStatus !== 'undefined') {
            localStorage.setItem('sellerRequestStatus', user.sellerRequestStatus);
        } else {
            localStorage.removeItem('sellerRequestStatus');
        }
        return user;
    }
    clearToken();
    return null;
}


// Hàm xử lý yêu cầu đăng ký bán hàng (đã cung cấp ở lượt trước, đảm bảo nó ở đây)
async function handleSellerRegistrationRequest(event) {
    event.preventDefault();
    const form = event.target;
    const storeName = form.storeName.value.trim();
    const businessLicense = form.businessLicense.value.trim();
    const messageEl = document.getElementById('seller-request-message');

    if (messageEl) {
        messageEl.textContent = '';
        messageEl.className = '';
        messageEl.style.display = 'none';
    }

    if (!storeName) {
        if (messageEl) {
            messageEl.textContent = 'Vui lòng nhập tên cửa hàng mong muốn.';
            messageEl.className = 'error-message';
            messageEl.style.display = 'block';
        }
        return;
    }

    const requestBody = { storeName, businessLicense };
    const result = await callApi(USER_API_BASE_URL, '/users/request-seller', 'POST', requestBody, true);

    if (result.ok) {
        if (messageEl) {
            messageEl.textContent = 'Yêu cầu đăng ký bán hàng đã được gửi. Vui lòng chờ quản trị viên phê duyệt.';
            messageEl.className = 'success-message';
            messageEl.style.display = 'block';
        }
        form.reset();
        const openBtn = document.getElementById('openSellerRequestModalBtn');
        if(openBtn) openBtn.style.display = 'none';
        const sellerStatusMsg = document.getElementById('seller-status-message');
        if(sellerStatusMsg) sellerStatusMsg.textContent = 'Yêu cầu trở thành người bán đang chờ xử lý.';

        setTimeout(() => {
            const sellerRequestModal = document.getElementById('sellerRequestModal');
            if (sellerRequestModal) sellerRequestModal.style.display = 'none';
        }, 3000);
    } else {
        if (messageEl) {
            messageEl.textContent = `Lỗi: ${result.data?.message || result.error || 'Gửi yêu cầu thất bại.'}`;
            messageEl.className = 'error-message';
            messageEl.style.display = 'block';
        }
    }
}

async function displayProfileOnPage() { 
    const els = { 
        info: document.getElementById('profile-info'), 
        loading: document.getElementById('profile-loading'), 
        error: document.getElementById('profile-error') 
    };
    const openSellerRequestModalBtn = document.getElementById('openSellerRequestModalBtn');
    const sellerStatusMsg = document.getElementById('seller-status-message');
    const profileStoreActionsDiv = document.getElementById('profile-store-actions'); // Lấy div cha của nút xem cửa hàng
    const btnViewMyStore = document.getElementById('btn-view-my-store');

    // Reset trạng thái ban đầu
    if (els.loading) els.loading.style.display = 'block'; 
    if (els.info) els.info.style.display = 'none'; 
    if (els.error) els.error.style.display = 'none';
    if (openSellerRequestModalBtn) openSellerRequestModalBtn.style.display = 'none';
    if (sellerStatusMsg) sellerStatusMsg.textContent = '';
    if (profileStoreActionsDiv) profileStoreActionsDiv.style.display = 'none'; // Ẩn cả khối action cửa hàng
    if (btnViewMyStore) btnViewMyStore.style.display = 'none';


    if (!isLoggedIn()) {
        if (els.error) {
           els.error.textContent = 'Bạn cần đăng nhập để xem thông tin.'; 
           els.error.style.display = 'block';
        }
        if (els.loading) els.loading.style.display = 'none'; 
        return;
    }

    const user = await loadProfileData(); // loadProfileData đã lưu userRole và sellerRequestStatus
    // fetchAndStoreMyStoreId cũng đã được gọi ở DOMContentLoaded hoặc handleLogin

    if (els.loading) els.loading.style.display = 'none';
    
    if (user) {
        if (els.info) {
            els.info.style.display = 'block';
            document.getElementById('profile-username').textContent = user.username || 'N/A';
            document.getElementById('profile-name').textContent = user.name || 'N/A';
            document.getElementById('profile-email').textContent = user.email || 'N/A';
            document.getElementById('profile-dob').textContent = user.dob ? new Date(user.dob).toLocaleDateString('vi-VN') : 'N/A';
            const currentRole = getUserRole(); 
            document.getElementById('profile-role').textContent = currentRole || 'User';
        }

        // Xử lý hiển thị nút/trạng thái đăng ký bán hàng và nút xem cửa hàng
        const currentRole = getUserRole();
        const sellerRequestStatus = localStorage.getItem('sellerRequestStatus'); // Lấy từ LS
        const userStoreId = localStorage.getItem('userStoreId'); // Lấy từ LS

        if (openSellerRequestModalBtn && sellerStatusMsg) {
            if (currentRole === 'ADMIN') {
                openSellerRequestModalBtn.style.display = 'none';
                sellerStatusMsg.textContent = 'Bạn là Quản trị viên.';
            } else if (currentRole === 'SELLER') {
                openSellerRequestModalBtn.style.display = 'none';
                if (userStoreId) { // Seller đã được duyệt và có storeId
                    sellerStatusMsg.textContent = 'Bạn đã là người bán và có cửa hàng.';
                    sellerStatusMsg.className = 'success-message';
                    if (profileStoreActionsDiv) profileStoreActionsDiv.style.display = 'block'; // Hiện khối action
                    if (btnViewMyStore) btnViewMyStore.style.display = 'inline-block'; // Hiện nút xem cửa hàng
                } else { // Seller nhưng chưa có storeId (có thể đang chờ duyệt store cụ thể hoặc lỗi)
                    sellerStatusMsg.textContent = 'Bạn là người bán nhưng thông tin cửa hàng chưa sẵn sàng.';
                    sellerStatusMsg.className = 'info-message';
                }
            } else if (sellerRequestStatus === 'PENDING') { // Là USER và đang chờ duyệt
                openSellerRequestModalBtn.style.display = 'none';
                sellerStatusMsg.textContent = 'Yêu cầu trở thành người bán của bạn đang chờ xử lý.';
                sellerStatusMsg.className = 'info-message';
            } else { // Là USER và chưa gửi yêu cầu hoặc bị từ chối
                openSellerRequestModalBtn.style.display = 'inline-block';
                sellerStatusMsg.textContent = '';
            }
        }
    } else {
        if (els.error) {
            els.error.textContent = 'Không thể tải thông tin hồ sơ. Vui lòng thử lại.'; 
            els.error.style.display = 'block';
        }
    }
}
async function handleViewMyStore() {
    const myStoreInfoContainer = document.getElementById('my-store-info-container');
    const myStoreNameEl = document.getElementById('my-store-name');
    const myStoreIdEl = document.getElementById('my-store-id');
    const myStoreLicenseEl = document.getElementById('my-store-license');
    const myStoreProductsEl = document.getElementById('my-store-products-profile');

    if (!myStoreInfoContainer || !myStoreNameEl || !myStoreIdEl || !myStoreLicenseEl || !myStoreProductsEl) {
        console.error("Một hoặc nhiều element để hiển thị thông tin cửa hàng của tôi không tìm thấy.");
        alert("Lỗi giao diện: Không thể hiển thị thông tin cửa hàng.");
        return;
    }

    const currentUserId = localStorage.getItem('currentUserId');
    const currentUserStoreId = localStorage.getItem('userStoreId');

    if (!currentUserId || !currentUserStoreId) {
        alert("Không tìm thấy thông tin người dùng hoặc cửa hàng. Vui lòng đăng nhập lại với tài khoản Seller.");
        myStoreInfoContainer.style.display = 'none'; // Ẩn nếu có lỗi
        return;
    }

    myStoreInfoContainer.style.display = 'block'; // Hiển thị container
    myStoreNameEl.textContent = 'Đang tải...';
    myStoreIdEl.textContent = 'Đang tải...';
    myStoreLicenseEl.textContent = 'Đang tải...';
    myStoreProductsEl.innerHTML = '<p>Đang tải sản phẩm của cửa hàng...</p>';

    // Gọi API GET /users/{userId}/store (API của bạn)
    const result = await callApi(USER_API_BASE_URL, `/users/${currentUserId}/store`, 'GET', null, true);
    console.log("API response cho thông tin cửa hàng của tôi:", result);

    if (result.ok && result.data && result.data.result) {
        const storeData = result.data.result; 

        // Kiểm tra storeId một lần nữa cho chắc chắn
        if (storeData.storeId !== currentUserStoreId) {
            console.warn("Store ID từ API không khớp với userStoreId trong localStorage. Có thể là lỗi dữ liệu.", storeData.storeId, currentUserStoreId);
            // Bạn có thể quyết định hiển thị lỗi hoặc dùng storeData.storeId
        }

        myStoreNameEl.textContent = storeData.storeName || 'N/A';
        myStoreIdEl.textContent = storeData.storeId || 'N/A';
        myStoreLicenseEl.textContent = storeData.businessLicense || 'N/A';
        
        // Hiển thị sản phẩm
        myStoreProductsEl.innerHTML = ''; 
        const productList = storeData.products; // Dựa theo image_92349c.jpg
        
        if (productList && Array.isArray(productList) && productList.length > 0) {
            productList.forEach(p => {
                let imgUrl = p.imageUrl || `https://placehold.co/130x90/EFEFEF/AAAAAA&text=Ảnh`;
                // Xử lý PRODUCT_IMAGE_BASE_URL
                if (imgUrl.startsWith('http://productservice')) { 
                    imgUrl = imgUrl.replace(/^http:\/\/productservice:\d+/, PRODUCT_IMAGE_BASE_URL);
                } else if (imgUrl.startsWith('http://localhost:8081')) { 
                    imgUrl = imgUrl.replace('http://localhost:8081', PRODUCT_IMAGE_BASE_URL);
                } else if (!imgUrl.startsWith('http://') && !imgUrl.startsWith('https://') && imgUrl.includes('/')) {
                    imgUrl = `${PRODUCT_IMAGE_BASE_URL}${imgUrl}`;
                } else if (!imgUrl.startsWith('http://') && !imgUrl.startsWith('https://') && !imgUrl.includes('/')) {
                    imgUrl = `${PRODUCT_IMAGE_BASE_URL}/product-images/${imgUrl}`;
                }

                const productItemDiv = document.createElement('div');
                productItemDiv.className = 'modal-product-item'; // Tái sử dụng class CSS
                productItemDiv.innerHTML = `
                    <a href="product-detail.html?id=${p.id}" target="_blank" title="${p.name || ''}">
                       <img src="${imgUrl}" alt="${p.name || 'Sản phẩm'}" 
                            onerror="this.onerror=null; this.src='https://placehold.co/130x90/EFEFEF/AAAAAA&text=Ảnh lỗi';">
                       <p class="product-name-modal">${p.name || 'N/A'}</p>
                    </a>
                    <p class="price-modal">${(parseFloat(p.price) || 0).toLocaleString('vi-VN', {style: 'currency', currency: 'VND'})}</p>
                `;
                myStoreProductsEl.appendChild(productItemDiv);
            });
        } else {
            myStoreProductsEl.innerHTML = '<p>Cửa hàng của bạn chưa có sản phẩm nào.</p>';
        }
    } else {
        myStoreNameEl.textContent = 'Lỗi';
        myStoreIdEl.textContent = 'N/A';
        myStoreLicenseEl.textContent = 'N/A';
        myStoreProductsEl.innerHTML = `<p class="error-message">Không thể tải thông tin cửa hàng: ${result.data?.message || result.error || 'Lỗi không xác định.'}</p>`;
    }
}
// --- Categories & Sidebar ---
async function loadCategoriesAndBuildMap(selectId = null) {
    const selectEl = selectId ? document.getElementById(selectId) : null;

    if (selectId && !selectEl) {
        console.error(`loadCategoriesAndBuildMap: Select element with ID "${selectId}" không tìm thấy.`);
    }

    const defaultText = selectId === 'filter-categoryId' ? "-- Tất cả danh mục --" : "-- Chọn danh mục --";

    if (selectEl) {
        selectEl.innerHTML = '';
        const defaultOption = document.createElement('option');
        defaultOption.value = "";
        defaultOption.textContent = defaultText;
        selectEl.appendChild(defaultOption);
        selectEl.value = "";
    }

    const result = await callApi(PRODUCT_API_BASE_URL, '/categories', 'GET');
    categoryMap.clear(); 

if (result.ok && result.data) {
    // Hỗ trợ tất cả các kiểu JSON trả về
    let categories = [];
    if (Array.isArray(result.data)) {
        categories = result.data;
    } else if (Array.isArray(result.data.content)) {
        categories = result.data.content;
    } else if (Array.isArray(result.data.result)) {
        categories = result.data.result;
    }

    categories.forEach(cat => {
        if (cat.id && cat.name) {
            categoryMap.set(String(cat.id), cat.name);
            if (selectEl) {
                const o = document.createElement('option');
                o.value = cat.id;
                o.textContent = cat.name;
                selectEl.appendChild(o);
            }
        }
    });
    console.log("✅ Đã tải danh mục:", categories);
} else {
    console.error('❌ Lỗi tải danh mục từ API:', result.error || result.data?.message);
}
}
function openSidebar() {
    if (categorySidebarGlobal) categorySidebarGlobal.classList.add('sidebar-visible');
    if (sidebarOverlayGlobal) sidebarOverlayGlobal.style.display = 'block';
    document.body.classList.add('sidebar-open');
}

function closeSidebar() {
    if (categorySidebarGlobal) categorySidebarGlobal.classList.remove('sidebar-visible');
    if (sidebarOverlayGlobal) sidebarOverlayGlobal.style.display = 'none';
    document.body.classList.remove('sidebar-open');
}

function populateCategorySidebar() {
    const sidebarList = document.getElementById('category-sidebar-list');
    if (!sidebarList) { console.error("Không tìm thấy #category-sidebar-list"); return; }
    if (categoryMap.size > 0) {
        sidebarList.innerHTML = '';
        categoryMap.forEach((name, id) => {
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.href = `products.html?categoryId=${id}`;
            a.textContent = name;
            a.addEventListener('click', closeSidebar);
            li.appendChild(a);
            sidebarList.appendChild(li);
        });
    } else sidebarList.innerHTML = '<li>Không có danh mục nào.</li>';
}

function setActiveNavLink() {
    const currentPage = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll('#main-nav a, #main-nav .nav-notification-container > a').forEach(link => {
        link.classList.remove('nav-active');
        let linkPage = (link.getAttribute('href') || "").split("/").pop() || "index.html";
        if (link.id === 'notification-bell-link' && currentPage === 'notifications.html') { // Đặc biệt cho chuông
             linkPage = 'notifications.html';
        }
        if (linkPage === currentPage) {
            link.classList.add('nav-active');
            if(link.id === 'notification-bell-link') link.closest('.nav-notification-container').classList.add('nav-active');
        } else {
            if(link.id === 'notification-bell-link') link.closest('.nav-notification-container').classList.remove('nav-active');
        }
    });
}
function applyFiltersAndLoad(page = 0) {
    const form = document.getElementById('filterForm');
    if (!form) {
        // Nếu không có form, gọi loadProducts với chỉ trang (có thể dùng cho trang chủ)
        loadProducts('product-grid-all', { page });
        return;
    }

    const filters = {
        q: form.q.value.trim(),
        minPrice: form.minPrice.value,
        maxPrice: form.maxPrice.value,
        categoryId: form.categoryId.value,
        sort: form.sort.value,
        page: page,
        size: 12 // Bạn có thể thay đổi số lượng sản phẩm mỗi trang ở đây
    };

    // Loại bỏ các bộ lọc rỗng khỏi object
    Object.keys(filters).forEach(key => {
        if (filters[key] === null || filters[key] === undefined || filters[key] === '') {
            delete filters[key];
        }
    });
    filters.page = page; // Đảm bảo page luôn được đặt

    // Cập nhật URL để người dùng có thể bookmark/share
    const urlParams = new URLSearchParams();
    Object.keys(filters).forEach(key => urlParams.append(key, filters[key]));
    // Dùng replaceState để không tạo lịch sử mới mỗi khi chuyển trang
    window.history.replaceState({ path: `${window.location.pathname}?${urlParams.toString()}` }, '', `${window.location.pathname}?${urlParams.toString()}`);

    // Tải sản phẩm với bộ lọc
    loadProducts('product-grid-all', filters);
}

// Thêm hàm này để hiển thị phân trang
function renderPagination(paginationData, containerId = 'pagination-controls') {
    const controlsContainer = document.getElementById(containerId);
    if (!controlsContainer) return;

    const { totalPages, number: currentPage, first, last } = paginationData;
    controlsContainer.innerHTML = ''; // Xóa phân trang cũ

    if (totalPages <= 1) return; // Không cần phân trang nếu chỉ có 1 trang

    const ul = document.createElement('ul');
    ul.className = 'pagination';

    // Hàm tạo 1 nút
    const createPageItem = (text, pageNum, isDisabled = false, isActive = false) => {
        const li = document.createElement('li');
        li.className = `page-item ${isDisabled ? 'disabled' : ''} ${isActive ? 'active' : ''}`;
        const a = document.createElement('a');
        a.className = 'page-link';
        a.href = '#';
        a.innerHTML = text; // Dùng innerHTML để có thể thêm icon
        if (!isDisabled) {
             a.dataset.page = pageNum;
        }
        li.appendChild(a);
        return li;
    };

    // Nút Trước
    ul.appendChild(createPageItem('&laquo;', currentPage - 1, first));

    // Hiển thị các trang (logic đơn giản: hiện 5 trang quanh trang hiện tại)
    let startPage = Math.max(0, currentPage - 2);
    let endPage = Math.min(totalPages - 1, currentPage + 2);

    if (startPage > 0) {
        ul.appendChild(createPageItem('1', 0));
        if (startPage > 1) {
             ul.appendChild(createPageItem('...', -1, true)); // Nút ...
        }
    }

    for (let i = startPage; i <= endPage; i++) {
        ul.appendChild(createPageItem(i + 1, i, false, i === currentPage));
    }

    if (endPage < totalPages - 1) {
         if (endPage < totalPages - 2) {
             ul.appendChild(createPageItem('...', -1, true));
         }
        ul.appendChild(createPageItem(totalPages, totalPages - 1));
    }

    // Nút Sau
    ul.appendChild(createPageItem('&raquo;', currentPage + 1, last));

    controlsContainer.appendChild(ul);

    // Thêm listener (chỉ 1 lần cho container)
    if (!controlsContainer.dataset.listenerAttached) {
        controlsContainer.addEventListener('click', (e) => {
            e.preventDefault();
            const link = e.target.closest('.page-link');
            if (link && !link.closest('.disabled') && !link.closest('.active')) {
                const page = link.dataset.page;
                if (page) {
                     applyFiltersAndLoad(parseInt(page, 10));
                }
            }
        });
        controlsContainer.dataset.listenerAttached = 'true';
    }
}

// --- Products Listing ---
async function loadProducts(containerId, filters = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '<p>Đang tải sản phẩm...</p>';
    const paginationContainer = document.getElementById('pagination-controls');
    if (paginationContainer) paginationContainer.innerHTML = ''; // Xóa phân trang khi tải lại

    const params = new URLSearchParams();

    // Thêm filters vào params
    Object.keys(filters).forEach(key => {
        if (filters[key] !== null && filters[key] !== undefined && filters[key] !== '') {
            params.append(key, filters[key]);
        }
    });

    // Nếu không có page/size, đặt mặc định (quan trọng cho trang chủ)
    if (!params.has('page')) params.append('page', 0);
    if (!params.has('size')) params.append('size', 12);

    // *** QUAN TRỌNG: Sử dụng endpoint mới từ hình ảnh ***
    // PRODUCT_API_BASE_URL = 'http://192.168.0.45:8081/api/v1'
    // Endpoint: /seller/products
    const endpoint = `/products?${params.toString()}`;
    console.log("Calling API:", PRODUCT_API_BASE_URL + endpoint); // Log để kiểm tra
    const result = await callApi(PRODUCT_API_BASE_URL, endpoint, 'GET', null, true); // Không cần auth ?

    if (result.ok && result.data && Array.isArray(result.data.content)) {
        const products = result.data.content;

        if (products.length > 0) {
            container.innerHTML = '';
            products.forEach(p => {
                const itemDiv = document.createElement('div');
                itemDiv.className = 'product-item';

                let imgUrl = `https://placehold.co/300x200/EFEFEF/AAAAAA&text=${encodeURIComponent(p.name || 'SP')}`;
                const imageUrlFromApi = p.imageUrl;

                if (imageUrlFromApi) {
                    // *** CHÚ Ý: Cần sửa lại PRODUCT_IMAGE_BASE_URL nếu IP backend thay đổi ***
                    // Giả sử PRODUCT_IMAGE_BASE_URL là 'http://192.168.0.45:8081'
                    if (imageUrlFromApi.startsWith('http://') || imageUrlFromApi.startsWith('https://')) {
                         imgUrl = imageUrlFromApi.replace('http://localhost:8081', PRODUCT_IMAGE_BASE_URL);
                    } else if (imageUrlFromApi.startsWith('/')) {
                        imgUrl = `${PRODUCT_IMAGE_BASE_URL}${imageUrlFromApi}`;
                    } else {
                         imgUrl = `${PRODUCT_IMAGE_BASE_URL.replace(/\/$/, '')}/product-images/${imageUrlFromApi}`;
                    }
                }

                const pLink = `product-detail.html?id=${p.id}`;
                itemDiv.innerHTML = `
                    <a href="${pLink}" class="product-item-link">
                       <img src="${imgUrl}"
                             alt="${encodeURIComponent(p.name || 'Sản phẩm')}"
                             onerror="this.onerror=null; this.src='https://placehold.co/300x200/EFEFEF/AAAAAA&text=Ảnh lỗi';">
                        <h4>${p.name || 'Tên SP không rõ'}</h4>
                    </a>
                    <p class="price">${(parseFloat(p.price) || 0).toLocaleString('vi-VN', { style: 'currency', currency: 'VND' })}</p>
                    <button class="btn btn-sm btn-add-to-cart" data-product-id="${p.id}">Thêm vào giỏ</button>
                `;
                container.appendChild(itemDiv);
            });

            // Hiển thị phân trang nếu có dữ liệu phân trang
            if (result.data.totalPages !== undefined) {
                 renderPagination(result.data);
            }

        } else {
            container.innerHTML = `<p>Không tìm thấy sản phẩm nào phù hợp với bộ lọc.</p>`;
        }
    } else {
        container.innerHTML = `<p class="error-message">Lỗi tải sản phẩm: ${result.data?.message || result.error || `Server error with status ${result.status}`}</p>`;
    }
}

// === Cart Management via API ===
function updateCartUI(cartDataObject) {
    console.log("updateCartUI: Nhận được cartDataObject:", JSON.stringify(cartDataObject, null, 2));

    // Mặc định là giỏ hàng trống nếu cartDataObject là null hoặc không có items
    const itemsForCount = cartDataObject?.items || [];
    const totalDisplayItems = itemsForCount.reduce((sum, item) => {
        const quantity = parseInt(item.quantity, 10); // Đảm bảo quantity là số
        return sum + (isNaN(quantity) ? 0 : quantity);
    }, 0);

    // Cập nhật số lượng trên tất cả các span.cart-item-count-nav
    document.querySelectorAll('span.cart-item-count-nav').forEach(el => {
        if (el) {
            el.textContent = totalDisplayItems > 0 ? ` (${totalDisplayItems})` : '';
            el.style.display = totalDisplayItems > 0 ? 'inline' : 'none';
        }
    });

    // Cập nhật icon giỏ hàng nổi
    const floatIcon = document.getElementById('floating-cart-icon');
    const floatCount = document.getElementById('floating-cart-count');
    if (floatIcon && floatCount) {
        floatIcon.style.display = totalDisplayItems > 0 ? 'flex' : 'none'; // Giả sử dùng flex để căn giữa
        if (totalDisplayItems > 0) {
            floatCount.textContent = totalDisplayItems;
        }
    }

    // Chỉ gọi renderCartPageItemsAPI nếu đang ở trang cart.html
    // và các element cần thiết cho việc render giỏ hàng tồn tại
    if (window.location.pathname.includes('cart.html')) {
        const gridEl = document.getElementById('cart-grid');
        const summaryEl = document.getElementById('cart-summary');
        if (gridEl && summaryEl) {
            console.log("updateCartUI: Đang ở trang cart.html, gọi renderCartPageItemsAPI với cartDataObject:", JSON.stringify(cartDataObject, null, 2));
            renderCartPageItemsAPI(cartDataObject); // Truyền cartDataObject (có thể là null)
        } else {
            console.warn("updateCartUI: Không thể gọi renderCartPageItemsAPI vì #cart-grid hoặc #cart-summary không tìm thấy trên trang cart.html, mặc dù URL khớp.");
        }
    }
}
async function fetchCartData() {
    if (!isLoggedIn()) {
        updateCartUI(null); // Cập nhật UI thành giỏ hàng trống nếu chưa đăng nhập
        console.log("fetchCartData: Người dùng chưa đăng nhập, không fetch giỏ hàng.");
        return null;
    }

    console.log("fetchCartData: Đang gọi API GET /my-cart...");
    const result = await callApi(CART_API_BASE_URL, '/my-cart', 'GET', null, true);

    console.log("fetchCartData: Raw result từ /my-cart:", JSON.stringify(result, null, 2));

    // Xử lý kết quả từ API
    if (result.ok && result.data) {
        if (result.data.result) {
            // API trả về cấu trúc có trường "result" chứa dữ liệu giỏ hàng
            console.log("fetchCartData: Tải giỏ hàng thành công, truyền data.result vào updateCartUI:", result.data.result);
            updateCartUI(result.data.result);
            return result.data.result;
        } else if (result.data.code === 200 && result.data.result === null) {
            // API trả về thành công nhưng không có giỏ hàng (result là null)
            console.log("fetchCartData: Tải giỏ hàng thành công, nhưng không có dữ liệu giỏ hàng (result is null).", result.data);
            updateCartUI(null); // Coi như giỏ hàng trống
            return null;
        } else if (result.data.id && Array.isArray(result.data.items)) {
            // Trường hợp API trả về đối tượng giỏ hàng trực tiếp trong result.data (không có trường "result" lồng nhau)
             console.log("fetchCartData: Tải giỏ hàng thành công, truyền data trực tiếp vào updateCartUI (vì có items và id):", result.data);
            updateCartUI(result.data);
            return result.data;
        }
        else {
            // Trường hợp response.ok nhưng cấu trúc data không như mong đợi (không có result.data.result hoặc result.data.items)
            console.warn("fetchCartData: Tải giỏ hàng thành công nhưng cấu trúc dữ liệu không như mong đợi.", result.data);
            updateCartUI(null); // Không có dữ liệu giỏ hàng hợp lệ
            return null;
        }
    } else if (result.status === 401 || result.status === 403) {
        console.warn("fetchCartData: Lỗi xác thực khi tải giỏ hàng. Token có thể đã hết hạn. Đang đăng xuất...");
        updateCartUI(null);
        handleLogout(); // Tự động đăng xuất
        return null;
    } else {
        // Các lỗi khác (ví dụ: 500, lỗi mạng đã được callApi xử lý phần nào)
        console.error(`WorkspaceCartData: Lỗi tải giỏ hàng. Status: ${result.status}`, result.data?.message || result.error);
        updateCartUI(null);
        return null;
    }
}
async function addToCartAPI(productId, quantity = 1, showAlert = true) { /* ... Giữ nguyên logic cũ ... */
    if (!isLoggedIn()) { alert("Bạn cần đăng nhập."); window.location.href = 'login.html'; return false; }
    if (!productId || quantity <= 0) { if (showAlert) alert("Thông tin sản phẩm không hợp lệ."); return false; }
    const body = { productId: String(productId), quantity };
    const result = await callApi(CART_API_BASE_URL, '/my-cart/items', 'POST', body, true);
    if (result.ok) {
        if (showAlert) alert("Đã thêm sản phẩm vào giỏ!");
    await fetchCartData();
    } else {
    let userMessage = `Lỗi thêm vào giỏ: ${result.data?.message || result.error || 'Lỗi không xác định.'}`;
    if (result.data?.code === "2102") { // Kiểm tra mã lỗi cụ thể
        userMessage = "Lỗi thêm vào giỏ: Sản phẩm này hiện không có sẵn hoặc thông tin sản phẩm không thể được truy xuất. Vui lòng thử lại sau.";
    }
    if (showAlert) alert(userMessage);
}
}
/**
 * Render các mục sản phẩm trong giỏ hàng và tóm tắt giỏ hàng trên trang cart.html.
 * @param {object | null} cartData Dữ liệu giỏ hàng từ API (chứa trường 'items' và 'grandTotal') hoặc null.
 */
/**
 * Render các mục sản phẩm trong giỏ hàng và tóm tắt giỏ hàng trên trang cart.html.
 * @param {object | null} cartData Dữ liệu giỏ hàng từ API (chứa trường 'items' và 'grandTotal') hoặc null.
 */
// Trong file main.js

function renderCartPageItemsAPI(cartData) {
    console.log("renderCartPageItemsAPI: Bắt đầu với cartData:", JSON.stringify(cartData, null, 2));

    const gridEl = document.getElementById('cart-grid');
    const summaryEl = document.getElementById('cart-summary');

    if (!gridEl || !summaryEl) {
        console.warn("renderCartPageItemsAPI: Không tìm thấy phần tử #cart-grid hoặc #cart-summary trên trang. Hàm sẽ không render.");
        return;
    }

    const cartItems = cartData?.items || [];
    const totalAmount = cartData?.grandTotal || 0;

    console.log(`renderCartPageItemsAPI: Số lượng cartItems được trích xuất: ${cartItems.length}`);
    if (cartItems.length > 0) {
        console.log("renderCartPageItemsAPI: Chi tiết cartItems:", JSON.stringify(cartItems, null, 2));
    }

    if (cartItems.length === 0) {
        gridEl.innerHTML = '<p>Giỏ hàng của bạn đang trống.</p>';
        summaryEl.innerHTML = '';
        console.log("renderCartPageItemsAPI: Đã render thông báo 'Giỏ hàng trống'.");
        return;
    }

    console.log("renderCartPageItemsAPI: Đang tiến hành render bảng sản phẩm...");
    gridEl.innerHTML = '';
    const table = document.createElement('table');
    table.className = 'cart-table';
    table.innerHTML = `
        <thead>
            <tr>
                <th data-label="Ảnh">Ảnh</th>
                <th data-label="Sản phẩm">Sản phẩm</th>
                <th data-label="Giá">Giá</th>
                <th style="text-align:center;" data-label="Số lượng">Số lượng</th>
                <th style="text-align:right;" data-label="Thành tiền">Thành tiền</th>
                <th data-label="Xóa">Xóa</th>
            </tr>
        </thead>
        <tbody></tbody>
    `;
    const tbody = table.querySelector('tbody');

    cartItems.forEach((item, index) => {
        console.log(`renderCartPageItemsAPI: Đang xử lý item ${index + 1}/${cartItems.length}:`, JSON.stringify(item, null, 2));

        const productId = item.productId; // Sử dụng productId thay vì cartDetailId
        const productName = item.productName || 'Sản phẩm không xác định';
        const productPrice = parseFloat(item.currentPrice) || 0;
        const quantity = parseInt(item.quantity, 10) || 0;
        const itemSubtotal = parseFloat(item.lineItemTotal) || 0;

        let imageUrlFromApi = item.imageUrl;
        let resolvedProductImageUrl = `https://placehold.co/60x60/EFEFEF/AAAAAA&text=${encodeURIComponent(productName.substring(0,10))}`;

        if (imageUrlFromApi) {
            if (imageUrlFromApi.startsWith('http://') || imageUrlFromApi.startsWith('https://')) {
                if (imageUrlFromApi.startsWith('http://localhost:8081')) {
                    resolvedProductImageUrl = imageUrlFromApi.replace('http://localhost:8081', PRODUCT_IMAGE_BASE_URL);
                } else {
                    resolvedProductImageUrl = imageUrlFromApi;
                }
            } else if (imageUrlFromApi.startsWith('/')) {
                resolvedProductImageUrl = `${PRODUCT_IMAGE_BASE_URL}${imageUrlFromApi}`;
            } else {
                resolvedProductImageUrl = `${PRODUCT_IMAGE_BASE_URL.replace(/\/$/, '')}/product-images/${imageUrlFromApi}`;
            }
        }

        if (!productId) {
            console.error(`renderCartPageItemsAPI: Item thứ ${index + 1} thiếu 'productId'. Item data:`, item);
        }

        const tr = document.createElement('tr');
        tr.className = 'cart-item-row';
        tr.innerHTML = `
            <td class="cart-item-image-cell" data-label="Ảnh">
                <img src="${resolvedProductImageUrl}"
                     alt="${encodeURIComponent(productName)}"
                     class="cart-item-image" onerror="this.onerror=null; this.src='https://placehold.co/60x60/EFEFEF/AAAAAA&text=Ảnh lỗi';">
            </td>
            <td class="cart-item-name-cell" data-label="Sản phẩm">${productName}</td>
            <td class="cart-item-price-cell" data-label="Giá">${productPrice.toLocaleString('vi-VN', { style: 'currency', currency: 'VND' })}</td>
            <td class="cart-item-quantity-cell" data-label="Số lượng">
                <input type="number" class="cart-item-quantity-input-api"
                       data-product-id="${productId}"  // Sử dụng productId
                       value="${quantity}"
                       min="0"
                       aria-label="Số lượng cho ${productName}">
            </td>
            <td class="cart-item-subtotal-cell" data-label="Thành tiền" style="text-align:right;">${itemSubtotal.toLocaleString('vi-VN', { style: 'currency', currency: 'VND' })}</td>
            <td class="cart-item-action-cell" data-label="Xóa">
                <button class="btn btn-remove-from-cart-api btn-danger btn-sm"
                        data-product-id="${productId}"  // Sử dụng productId
                        title="Xóa ${productName} khỏi giỏ">Xóa</button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    gridEl.appendChild(table);

    summaryEl.innerHTML = `
        <div class="cart-summary-content">
            <h3>Tổng cộng: <span>${totalAmount.toLocaleString('vi-VN', { style: 'currency', currency: 'VND' })}</span></h3>
            <button class="btn btn-checkout btn-primary">Tiến hành Thanh toán</button>
        </div>
    `;
    console.log("renderCartPageItemsAPI: Đã render xong bảng sản phẩm và tóm tắt giỏ hàng.");
}
async function updateCartItemQuantityAPI(productId, newQuantityStr) {
    if (!isLoggedIn() || !productId) {
        alert("Bạn cần đăng nhập hoặc ID sản phẩm không hợp lệ.");
        return;
    }
    const newQuantity = parseInt(newQuantityStr, 10);
    if (isNaN(newQuantity) || newQuantity < 0) {
        alert("Số lượng không hợp lệ.");
        await fetchCartData();
        return;
    }
    if (newQuantity === 0) {
        await removeCartItemAPI(productId, false);
        return;
    }
    const endpoint = `/my-cart/items/${productId}?quantity=${newQuantity}`; // Gửi quantity trong query parameter
    const result = await callApi(CART_API_BASE_URL, endpoint, 'PUT', null, true);
    if (result.ok) {
        await fetchCartData();
    } else {
        alert(`Lỗi cập nhật số lượng: ${result.data?.message || result.error}`);
        await fetchCartData();
    }
}
async function removeCartItemAPI(productId, confirmDelete = true) {
    if (!isLoggedIn() || !productId) {
        alert("Bạn cần đăng nhập hoặc ID sản phẩm không hợp lệ.");
        return;
    }
    if (confirmDelete && !confirm('Xóa sản phẩm này khỏi giỏ?')) {
        return;
    }
    const result = await callApi(CART_API_BASE_URL, `/my-cart/items/${productId}`, 'DELETE', null, true);
    if (result.ok) {
        await fetchCartData();
    } else {
        alert(`Lỗi xóa sản phẩm: ${result.data?.message || result.error}`);
    }
}

// --- Product Detail Page ---
// --- Product Detail Page ---
async function loadProductDetail() {
    const contentEl = document.getElementById('product-detail-content');
    if (!contentEl) return;

    const productId = new URLSearchParams(window.location.search).get('id');
    if (!productId) {
        contentEl.innerHTML = '<p class="error-message">ID sản phẩm không hợp lệ.</p>';
        return;
    }

    contentEl.innerHTML = '<p>Đang tải...</p>';
    if (categoryMap.size === 0) {
        await loadCategoriesAndBuildMap();
    }

    // Gọi API để lấy chi tiết sản phẩm
    const result = await callApi(PRODUCT_API_BASE_URL, `/products/${productId}`, 'GET', null, true); 

    if (result.ok && result.data) {
        const p = result.data; // p là đối tượng sản phẩm
        document.title = `${p.name || 'Sản phẩm'} - HyperBuy`;

        // ... (Phần code chuẩn bị imgUrl, pName, pPriceNum, productCategoryName, mainDesc, techSpecsHtml, sellerInfoHtml giữ nguyên như trước)
        let imgUrl = p.imageUrl || `https://placehold.co/400x300/EFEFEF/AAAAAA&text=${encodeURIComponent(p.name || 'SP')}`;
        if (imgUrl.startsWith('http://productservice')) {
            imgUrl = imgUrl.replace(/^http:\/\/productservice:\d+/, PRODUCT_IMAGE_BASE_URL);
        } else if (imgUrl.startsWith('http://localhost:8081')) {
            imgUrl = imgUrl.replace('http://localhost:8081', PRODUCT_IMAGE_BASE_URL);
        } else if (!imgUrl.startsWith('http://') && !imgUrl.startsWith('https://') && imgUrl.includes('/')) {
            imgUrl = `${PRODUCT_IMAGE_BASE_URL}${imgUrl}`;
        } else if (!imgUrl.startsWith('http://') && !imgUrl.startsWith('https://') && !imgUrl.includes('/')) {
            imgUrl = `${PRODUCT_IMAGE_BASE_URL}/product-images/${imgUrl}`;
        }
        const pName = p.name || 'Tên SP không rõ';
        const pPriceNum = parseFloat(p.price) || 0;
        let productCategoryName = p.category?.name || (p.categoryId && categoryMap.get(String(p.categoryId))) || 'Chưa phân loại';
        let mainDesc = p.description || 'Chưa có mô tả.';
        let techSpecsHtml = '';
        const descLines = mainDesc.split('\n');
        let specsArr = [];
        let generalDescLines = [];
        descLines.forEach(line => {
            (line.includes(':') && line.length < 100 && line.length > 3) ? specsArr.push(line) : generalDescLines.push(line);
        });
        mainDesc = generalDescLines.join('<br>');
        if (specsArr.length > 0) {
            techSpecsHtml = '<div class="tech-specs"><h3>Thông số kỹ thuật</h3><div class="tech-specs-columns">';
            specsArr.forEach(spec => {
                const parts = spec.split(':');
                const label = parts[0]?.trim();
                const value = parts.slice(1).join(':')?.trim() || (label ? '' : spec);
                if (label) techSpecsHtml += `<div class="spec-item"><strong>${label}:</strong> ${value}</div>`;
                else if (value) techSpecsHtml += `<div class="spec-item spec-value-only">${value}</div>`;
            });
            techSpecsHtml += '</div></div>';
        }
        let sellerInfoHtml = '';
        if (p.sellerInfo && (p.sellerInfo.userId || p.sellerInfo.storeId)) {
            const sellerDisplayName = p.sellerInfo.username || 'N/A';
            const sellerIdForButton = p.sellerInfo.userId; 
            sellerInfoHtml = `
                <div class="seller-info-section" style="margin-top: 15px; padding: 10px; background-color: #f9f9f9; border-radius: 5px;">
                    <p>Được bán bởi: <strong>${sellerDisplayName}</strong></p>
                    <button class="btn btn-secondary btn-sm btn-view-seller"
                            data-seller-id="${sellerIdForButton}" 
                            data-seller-username="${p.sellerInfo.username || ''}" 
                            data-seller-store="${p.sellerInfo.storeId || ''}" 
                            > 
                        Xem Chi Tiết Cửa Hàng
                    </button>
                </div>`;
        }

        // --- SỬA ĐỔI LOGIC HIỂN THỊ NÚT QUẢN TRỊ SẢN PHẨM CHO SELLER ---
        let productManagementControls = '';
        const currentUserRole = getUserRole();
        const currentUserId = localStorage.getItem('currentUserId');

        if (currentUserRole === 'SELLER' && p.sellerInfo && p.sellerInfo.userId && p.sellerInfo.userId === currentUserId) {
            const isActive = typeof p.active === 'boolean' ? p.active : true;
            const statusText = isActive ? '<span class="status-active" style="color: green; font-weight: bold;">Đang bán</span>' : '<span class="status-inactive" style="color: orange; font-weight: bold;">Ngưng bán</span>';
            const activateDeactivateButtonText = isActive ? 'Ngưng Bán Sản Phẩm' : 'Kích Hoạt Lại';
            const activateDeactivateButtonClass = isActive ? 'btn-deactivate-product' : 'btn-activate-product';
            const activateDeactivateButtonColor = isActive ? 'btn-warning' : 'btn-success';

            // Lấy storeId của sản phẩm để gắn vào data attribute
            const productStoreId = p.sellerInfo.storeId || ''; // Đảm bảo có giá trị fallback nếu cần

            productManagementControls = `
                <div class="product-management-controls" style="margin-top: 20px; padding-top:15px; border-top: 1px solid #eee;">
                    <h4>Quản lý sản phẩm của bạn</h4>
                    <p>Trạng thái: ${statusText}</p>
                    <a href="edit-product.html?id=${p.id}" class="btn btn-info btn-sm" style="margin-right: 5px;">Sửa Thông Tin</a>
                    <button class="btn ${activateDeactivateButtonColor} btn-sm ${activateDeactivateButtonClass}"
                            data-product-id="${p.id}"
                            data-store-id="${productStoreId}" 
                            style="margin-right: 5px;">${activateDeactivateButtonText}</button>
                    <button class="btn btn-danger btn-sm btn-seller-delete-product"
                            data-product-id="${p.id}"
                            data-store-id="${productStoreId}">Xóa Vĩnh Viễn SP</button> 
                </div>`;
        }

        // --- KẾT THÚC SỬA ĐỔI ---
        const productActionsHtml = p.active ? `
            <button class="btn btn-primary btn-add-to-cart" data-product-id="${p.id}">Thêm vào giỏ</button>
            <button class="btn btn-success btn-buy-now" data-product-id="${p.id}" style="margin-left: 10px;">Mua ngay</button>
        ` : '<p class="status-inactive" style="color: orange; font-weight: bold; margin-top:15px;">Sản phẩm này hiện đang ngưng bán.</p>';
        // Nếu sản phẩm không active, và người xem là chủ seller hoặc admin, vẫn có thể hiện nút quản lý ở trên.

        // --- Xây dựng HTML cuối cùng ---
        contentEl.innerHTML = `
            <div class="product-detail-container">
                <div class="product-detail-image">
                    <img src="${imgUrl}" alt="${encodeURIComponent(pName)}">
                </div>
                <div class="product-detail-info">
                    <h2>${pName}</h2>
                    <p class="price">${pPriceNum.toLocaleString('vi-VN', { style: 'currency', currency: 'VND' })}</p>
                    <p class="sku">SKU: ${p.sku || 'N/A'}</p>
                    <p class="category">Danh mục: ${productCategoryName}</p>
                    ${sellerInfoHtml}
                    <div class="product-actions">
                        ${productActionsHtml}
                    </div>
                    <div class="description">
                        <h3>Mô tả chung</h3>
                        <p>${mainDesc}</p>
                    </div>
                    ${techSpecsHtml}
                    ${productManagementControls} </div>
            </div>`;
    } else {
        contentEl.innerHTML = `<p class="error-message">Lỗi tải chi tiết sản phẩm: ${result.data?.message || result.error || 'Không tìm thấy sản phẩm'}. <a href="products.html">Quay lại danh sách sản phẩm</a>.</p>`;
    }
}
// --- Product Admin Forms (Add/Edit) ---
function setupCustomFileInput(inputFileId, chosenTextId) { /* ... Giữ nguyên ... */
    const input = document.getElementById(inputFileId); const textEl = document.getElementById(chosenTextId);
    if (input && textEl) input.addEventListener('change', function() { textEl.textContent = this.files[0] ? this.files[0].name : 'Không có tệp nào được chọn'; });
}
function setupImagePreview(inputFileId, previewImgId, fileChosenTextId = null) { /* ... Giữ nguyên ... */
    const inputEl = document.getElementById(inputFileId); const previewEl = document.getElementById(previewImgId);
    if (inputEl && previewEl) {
        inputEl.addEventListener('change', function() {
            const file = this.files[0];
            if (file) {
                if (file.size > 5 * 1024 * 1024) { alert("File quá lớn (max 5MB)."); this.value = ""; previewEl.src = '#'; previewEl.style.display = 'none'; return; }
                const reader = new FileReader();
                reader.onload = e => { previewEl.src = e.target.result; previewEl.style.display = 'block'; };
                reader.readAsDataURL(file);
            } else { previewEl.src = '#'; previewEl.style.display = 'none'; }
        });
    }
    if (fileChosenTextId) setupCustomFileInput(inputFileId, fileChosenTextId);
}
async function handleAddProduct(event) {
    event.preventDefault(); 
    const form = event.target;
    const msgEls = { success: document.getElementById('add-product-success-message'), error: document.getElementById('add-product-error-message') };
    Object.values(msgEls).forEach(el => {if(el){el.style.display='none'; el.textContent='';}});

    // *** LẤY storeId TỪ localStorage ***
    const storeId = localStorage.getItem('userStoreId');
    console.log("handleAddProduct - storeId từ localStorage:", storeId); // THÊM DÒNG NÀY
    // *** KIỂM TRA storeId ***
    if (!storeId) {
        if (msgEls.error) { 
            msgEls.error.textContent = 'Lỗi: Không tìm thấy thông tin cửa hàng. Đảm bảo bạn đã đăng nhập và có cửa hàng.'; 
            msgEls.error.style.display = 'block'; 
        }
        return; // Dừng lại nếu không có storeId
    }

    // *** THÊM storeId VÀO DỮ LIỆU GỬI ĐI ***
    const reqData = { 
        name: form.name.value, 
        sku: form.sku.value, 
        price: parseFloat(form.price.value), 
        description: form.description.value, 
        stockQuantity: parseInt(form.stockQuantity.value, 10), 
        categoryId: form.categoryId.value,
        storeId: storeId // <<<< THÊM VÀO ĐÂY
        // Backend có thể cần sellerId thay vì storeId, hãy kiểm tra lại
    };

    if (!reqData.name.trim() || !reqData.sku.trim() || isNaN(reqData.price) || reqData.price <= 0 || isNaN(reqData.stockQuantity) || reqData.stockQuantity < 0 || !reqData.categoryId) {
        if (msgEls.error) { msgEls.error.textContent = 'Lỗi: Vui lòng điền đúng và đủ thông tin.'; msgEls.error.style.display = 'block'; } return;
    }

    const formData = new FormData();
    formData.append('productRequest', new Blob([JSON.stringify(reqData)], { type: 'application/json' }));
    if (form.imageFile.files[0]) formData.append('imageFile', form.imageFile.files[0]);

    // Gọi API, đảm bảo có token (true, true)
    const result = await callApi(PRODUCT_API_BASE_URL, '/products', 'POST', formData, true, true);

    if (result.ok) {
        if(msgEls.success) {msgEls.success.textContent='Thêm SP thành công!'; msgEls.success.style.display='block';} 
        form.reset();
        // ... (reset preview ảnh, ...)
    } else if (msgEls.error) { 
        msgEls.error.textContent = `Lỗi: ${result.data?.message || result.error || 'Thêm thất bại'}`; 
        msgEls.error.style.display = 'block'; 
    }
}
async function loadProductForEdit(productId) {
    const form = document.getElementById('editProductForm'); //
    const pageContainer = document.getElementById('edit-product-container'); // Container chính

    if (!form || !pageContainer) {
        console.error("Form chỉnh sửa sản phẩm (#editProductForm) hoặc container chính (#edit-product-container) không tìm thấy."); //
        if (pageContainer) {
            pageContainer.innerHTML = "<p class='error-message'>Lỗi giao diện: Không tìm thấy các thành phần trang cần thiết.</p>"; //
        }
        return false;
    }
    form.style.display = 'none'; //
    // (Đoạn <p>Đang tải...</p> trong HTML sẽ hiển thị ban đầu)

    const result = await callApi(PRODUCT_API_BASE_URL, `/products/${productId}`, 'GET', null, true); //

    if (!result || !result.ok || !result.data) {
        // ... (xử lý lỗi API như cũ) ...
        let errorMessage = 'Không tìm thấy sản phẩm hoặc có lỗi xảy ra.'; //
        if (result && result.data?.message) { //
            errorMessage = result.data.message; //
        } else if (result && result.error) { //
            errorMessage = result.error; //
        }
        pageContainer.innerHTML = `<p class="error-message">Lỗi tải sản phẩm để sửa: ${errorMessage}. <a href="products.html">Quay lại danh sách</a>.</p>`; //
        form.style.display = 'none'; //
        return false; //
    }

    const p = result.data; //
    const currentUserRole = getUserRole(); //
    const currentUserId = localStorage.getItem('currentUserId'); //

    let canEditThisProduct = false;
    // ***** THAY ĐỔI LOGIC PHÂN QUYỀN Ở ĐÂY *****
    if (currentUserRole === 'SELLER') { //
        if (!p.sellerInfo || !p.sellerInfo.userId) { //
            console.warn("Dữ liệu sản phẩm không chứa sellerInfo.userId:", p); //
            pageContainer.innerHTML = `<h2>Chỉnh Sửa Sản Phẩm</h2><p class="error-message">Không thể xác định quyền chỉnh sửa do thiếu thông tin người bán trong dữ liệu sản phẩm. <a href="products.html">Quay lại</a>.</p>`; //
            form.style.display = 'none'; //
            return false; //
        }
        if (String(p.sellerInfo.userId) === String(currentUserId)) { //
            canEditThisProduct = true; //
        }
    }
    // ADMIN không còn quyền sửa ở đây nữa

    if (!canEditThisProduct) {
        let noPermissionMessage = 'Bạn không có quyền chỉnh sửa sản phẩm này.';
        if (currentUserRole === 'ADMIN') {
            noPermissionMessage = 'Quản trị viên không được phép chỉnh sửa chi tiết sản phẩm từ giao diện này.';
        }
        pageContainer.innerHTML = `<h2>Chỉnh Sửa Sản Phẩm</h2><p class="error-message">${noPermissionMessage} <a href="products.html">Quay lại</a>.</p>`; //
        form.style.display = 'none'; //
        return false; //
    }

    // ... (Phần còn lại của hàm loadProductForEdit giữ nguyên: kiểm tra storeId, tải categories, ẩn loading <p>, hiển thị form, điền dữ liệu)
    // Đảm bảo phần ẩn loading <p> hoạt động đúng với HTML:
    const loadingParagraphOriginal = pageContainer.querySelector('p:first-child'); //
    if (loadingParagraphOriginal && loadingParagraphOriginal.textContent.includes('Đang tải thông tin sản phẩm...')) { //
        loadingParagraphOriginal.textContent = 'Đang tải danh mục...'; //
    }

    await loadCategoriesAndBuildMap('edit-product-category-id'); //

    if (loadingParagraphOriginal) {
        loadingParagraphOriginal.style.display = 'none'; // Ẩn đoạn <p> "Đang tải..."
    }
    // ... (phần còn lại của hàm điền form như đã cung cấp)
    form.style.display = 'block'; // Hiển thị form
    document.title = `Chỉnh sửa: ${p.name || 'Sản phẩm'} - HyperBuy`; //

    document.getElementById('product-id').value = p.id; //
    form.elements['name'].value = p.name || ''; //
    form.elements['sku'].value = p.sku || '';   //
    form.elements['price'].value = p.price === undefined ? '' : p.price; //
    form.elements['description'].value = p.description || ''; //
    form.elements['stockQuantity'].value = p.stockQuantity === undefined ? 0 : p.stockQuantity; //

    const activeCheckbox = form.elements['active']; //
    if (activeCheckbox) { //
        activeCheckbox.checked = typeof p.active === 'boolean' ? p.active : true; //
    } else {
        console.warn("Không tìm thấy checkbox 'active' trong form. Bạn cần thêm <input type='checkbox' name='active'> nếu muốn quản lý trạng thái này."); //
    }
    // ... (phần xử lý ảnh, category select, storeId, chat button như trong phiên bản đã được cung cấp cho bạn)
     // Lưu storeId
    if (!p.sellerInfo || !p.sellerInfo.storeId) { //
        console.warn("Dữ liệu sản phẩm không chứa sellerInfo.storeId:", p); //
        pageContainer.innerHTML = `<h2>Chỉnh Sửa Sản Phẩm</h2><p class="error-message">Không thể xác định storeId của sản phẩm. Không thể tiến hành chỉnh sửa. <a href="products.html">Quay lại</a>.</p>`; //
        form.style.display = 'none'; //
        return false; //
    }
    const storeId = p.sellerInfo.storeId; //
    form.storeId = storeId; //


    // Xử lý ảnh hiện tại
    const currentImgPreview = document.getElementById('current-product-image-preview'); //
    const noImgText = document.getElementById('current-product-no-image'); //
    if (p.imageUrl) { //
        let editImgUrl = p.imageUrl; //
        if (editImgUrl.startsWith('http://productservice')) { //
            editImgUrl = editImgUrl.replace(/^http:\/\/productservice:\d+/, PRODUCT_IMAGE_BASE_URL); //
        } else if (editImgUrl.startsWith('http://localhost:8081')) { //
            editImgUrl = editImgUrl.replace('http://localhost:8081', PRODUCT_IMAGE_BASE_URL); //
        } else if (!editImgUrl.startsWith('http://') && !editImgUrl.startsWith('https://') && editImgUrl.includes('/')) { //
            editImgUrl = `${PRODUCT_IMAGE_BASE_URL}${editImgUrl}`; //
        } else if (!editImgUrl.startsWith('http://') && !editImgUrl.startsWith('https://') && !editImgUrl.includes('/')) { //
             editImgUrl = `${PRODUCT_IMAGE_BASE_URL}/product-images/${editImgUrl}`; //
        }
        if (currentImgPreview) { currentImgPreview.src = editImgUrl; currentImgPreview.style.display = 'block'; } //
        if (noImgText) noImgText.style.display = 'none'; //
    } else {
        if (currentImgPreview) { currentImgPreview.src = '#'; currentImgPreview.style.display = 'none'; } //
        if (noImgText) noImgText.style.display = 'block'; //
    }

    // Reset preview ảnh mới và input file
    const newImagePreview = document.getElementById('new-product-image-preview'); //
    const newImagePreviewBox = document.getElementById('new-image-preview-box'); //
    if (newImagePreview) { newImagePreview.src = '#'; } //
    if (newImagePreviewBox) { newImagePreviewBox.style.display = 'none'; } //

    const fileChosenTextEl = document.getElementById('file-chosen-text'); //
    if (fileChosenTextEl) fileChosenTextEl.textContent = 'Không có tệp nào được chọn'; //
    const imageFileInputEl = document.getElementById('edit-product-image-file'); //
    if (imageFileInputEl) imageFileInputEl.value = ""; //

    // Chọn danh mục sản phẩm
    const categorySelect = document.getElementById('edit-product-category-id'); //
    const categoryIdToSelect = String(p.category?.id || p.categoryId || ""); //
    if (categorySelect) { //
        if (categoryIdToSelect && Array.from(categorySelect.options).some(opt => String(opt.value) === categoryIdToSelect)) { //
            categorySelect.value = categoryIdToSelect; //
        } else {
            if (categoryIdToSelect) console.warn(`ID danh mục "${categoryIdToSelect}" từ sản phẩm "${p.name}" không tồn tại trong select.`); //
            categorySelect.value = ""; //
        }
    }
    // Chat button logic (giữ nguyên từ phiên bản trước)
    const chatButton = document.getElementById('chat-with-seller-button'); //
    if (chatButton) { //
        if (p.sellerInfo && p.sellerInfo.userId && currentUserRole !== 'SELLER') { //
            chatButton.style.display = 'block'; //
            chatButton.onclick = () => initiateChatWithSeller(p.sellerInfo.userId); //
        } else {
            chatButton.style.display = 'none'; //
        }
    }


    return true; //
}
async function handleUpdateProduct(event) {
    event.preventDefault();
    const form = event.target; // editProductForm
    const productId = form.productId.value; // Lấy từ input hidden name="productId"
    const msgEls = {
        success: document.getElementById('edit-product-success-message'),
        error: document.getElementById('edit-product-error-message')
    };


    // Ẩn thông báo cũ
    Object.values(msgEls).forEach(el => {
        if (el) {
            el.style.display = 'none';
            el.textContent = '';
        }
    });

    // Lấy giá trị từ form
    const name = form.elements['name'].value.trim();
    const sku = form.elements['sku'].value.trim();
    const priceStr = form.elements['price'].value;
    const description = form.elements['description'].value.trim();
    const stockQuantityStr = form.elements['stockQuantity'].value;
    const categoryId = form.elements['categoryId'].value;
    const activeCheckbox = form.elements['active'];


    // --- Client-side Validation ---
    if (!name) {
        if (msgEls.error) { msgEls.error.textContent = 'Lỗi: Tên sản phẩm không được để trống.'; msgEls.error.style.display = 'block'; }
        return;
    }
    if (!sku) {
        if (msgEls.error) { msgEls.error.textContent = 'Lỗi: SKU sản phẩm không được để trống.'; msgEls.error.style.display = 'block'; }
        return;
    }
    const price = parseFloat(priceStr);
    if (isNaN(price) || price <= 0) {
        if (msgEls.error) { msgEls.error.textContent = 'Lỗi: Giá sản phẩm không hợp lệ.'; msgEls.error.style.display = 'block'; }
        return;
    }
    const stockQuantity = parseInt(stockQuantityStr, 10);
    if (isNaN(stockQuantity) || stockQuantity < 0) {
        if (msgEls.error) { msgEls.error.textContent = 'Lỗi: Số lượng tồn kho không hợp lệ.'; msgEls.error.style.display = 'block'; }
        return;
    }
    if (!categoryId) {
        if (msgEls.error) { msgEls.error.textContent = 'Lỗi: Vui lòng chọn danh mục sản phẩm.'; msgEls.error.style.display = 'block'; }
        return;
    }
    // --- Kết thúc Client-side Validation ---

    const storeIdFromForm = form.storeId; // Lấy storeId mà loadProductForEdit đã lưu
    if (!storeIdFromForm) {
        if (msgEls.error) {
            msgEls.error.textContent = 'Lỗi: Không tìm thấy thông tin Store ID của sản phẩm để cập nhật.';
            msgEls.error.style.display = 'block';
        }
        return; // Không thể cập nhật nếu thiếu storeId
    }

    const reqData = {
        name: name,
        sku: sku,
        price: parseFloat(priceStr), // Đảm bảo parse
        description: description,
        stockQuantity: parseInt(stockQuantityStr, 10), // Đảm bảo parse
        categoryId: categoryId,
        storeId: storeIdFromForm // <<< THÊM storeId VÀO ĐÂY
    };
 if (activeCheckbox) {
        reqData.active = activeCheckbox.checked;
    } else {
        // Nếu không có checkbox active, bạn có thể muốn mặc định giá trị cho reqData.active
        // Ví dụ: reqData.active = true; hoặc lấy từ giá trị sản phẩm gốc nếu không muốn thay đổi.
        // Hoặc bỏ qua nếu backend xử lý được việc thiếu trường này khi cập nhật.
        // Để an toàn, nếu bạn không có checkbox, thì không nên gửi trường active nếu không chắc chắn.
    }

    const formData = new FormData();
    // Lưu ý: Backend của bạn đang mong đợi 'productRequest' là một phần của FormData.
    // Nếu backend của bạn đọc trực tiếp các trường từ productRequest như một đối tượng JSON thuần túy
    // và imageFile là một phần riêng, thì cách làm này đúng.
    formData.append('productRequest', new Blob([JSON.stringify(reqData)], { type: 'application/json' }));

    const imageFileInput = form.elements['imageFile']; // Lấy input file bằng name
    if (imageFileInput && imageFileInput.files[0]) {
        formData.append('imageFile', imageFileInput.files[0]);
    }

    // Gọi API
    // Đảm bảo PRODUCT_API_BASE_URL, productId, và callApi đã đúng
    const result = await callApi(PRODUCT_API_BASE_URL, `/products/${productId}`, 'PUT', formData, true, true); // true cuối là isFormData

    if (result.ok) {
        alert('Cập nhật sản phẩm thành công!');
        // Cân nhắc chuyển hướng về chi tiết sản phẩm hoặc danh sách sản phẩm
        window.location.href = `product-detail.html?id=${productId}`; // Hoặc 'products.html'
    } else {
        if (msgEls.error) {
            let errorMessage = 'Cập nhật thất bại. Vui lòng thử lại.';
            if (result.data && result.data.message) {
                errorMessage = result.data.message;
            } else if (result.error) {
                errorMessage = result.error;
            }
            // Xử lý thông báo lỗi 500 cụ thể hơn
            if (result.status === 500 && (errorMessage.includes('Uncategorized error') || errorMessage.includes('Cập nhật thất bại'))) {
                 msgEls.error.textContent = `Lỗi: Server gặp sự cố (500). Không thể xử lý yêu cầu. ${result.data?.message ? `Chi tiết: ${result.data.message}` : 'Hãy kiểm tra lại dữ liệu hoặc liên hệ quản trị viên.'}`;
            } else {
                 msgEls.error.textContent = `Lỗi (${result.status || 'không xác định'}): ${errorMessage}`;
            }
            msgEls.error.style.display = 'block';
        }
    }
}
async function handleDeactivateProduct(eventTarget) { // Nhận eventTarget (nút được bấm)
    const productId = eventTarget.dataset.productId;
    const storeId = eventTarget.dataset.storeId; // Lấy storeId từ data attribute của nút

    const userRole = getUserRole();
    if (!isLoggedIn() || (userRole !== 'ADMIN' && userRole !== 'SELLER')) {
        alert("Bạn không có quyền thực hiện hành động này.");
        return;
    }

    // Backend yêu cầu X-Store-Id
    if (!storeId) {
        alert("Lỗi: Không tìm thấy thông tin cửa hàng (Store ID) để thực hiện hành động này trên sản phẩm.");
        return;
    }

    if (!confirm('Bạn có chắc muốn NGƯNG BÁN sản phẩm này không? Sản phẩm sẽ không còn hiển thị cho khách hàng.')) {
        return;
    }

    const headers = { 'X-Store-Id': storeId }; // Chuẩn bị header
    // Body '1' có thể là yêu cầu của backend, giữ nguyên nếu đúng
    const result = await callApi(PRODUCT_API_BASE_URL, `/products/${productId}/deactivate`, 'PATCH', '1', true, false, headers);

    if (result.ok) {
        alert('Đã chuyển sản phẩm sang trạng thái ngưng bán thành công!');
        if (window.location.pathname.includes('product-detail.html')) {
            loadProductDetail();
        } else {
            const currentGridId = getCurrentProductListContainerId();
            if (currentGridId) loadProducts(currentGridId); else window.location.reload();
        }
    } else {
        alert(`Lỗi khi ngưng bán sản phẩm: ${result.data?.message || result.error || `Lỗi server với status ${result.status}`}`);
    }
}



// Hàm trợ giúp (đã có từ trước)
function getCurrentProductListContainerId() {
    if (document.getElementById('product-grid-home')) return 'product-grid-home';
    if (document.getElementById('product-grid-all')) return 'product-grid-all';
    return null;
}
async function handleActivateProduct(eventTarget) { // Nhận eventTarget
    const productId = eventTarget.dataset.productId;
    const storeId = eventTarget.dataset.storeId; // Lấy storeId từ data attribute

    const userRole = getUserRole();
    if (!isLoggedIn() || (userRole !== 'ADMIN' && userRole !== 'SELLER')) {
        alert("Bạn không có quyền thực hiện hành động này.");
        return;
    }

    if (!storeId) {
        alert("Lỗi: Không tìm thấy thông tin cửa hàng (Store ID) để thực hiện hành động này trên sản phẩm.");
        return;
    }

    if (!confirm('Bạn có chắc muốn KÍCH HOẠT LẠI sản phẩm này không? Sản phẩm sẽ được hiển thị lại cho khách hàng.')) {
        return;
    }

    const headers = { 'X-Store-Id': storeId }; // Chuẩn bị header
    const result = await callApi(PRODUCT_API_BASE_URL, `/products/${productId}/activate`, 'PATCH', '1', true, false, headers);

    if (result.ok) {
        alert('Đã kích hoạt lại sản phẩm thành công!');
        if (window.location.pathname.includes('product-detail.html')) {
            loadProductDetail();
        }
    } else {
        alert(`Lỗi khi kích hoạt sản phẩm: ${result.data?.message || result.error || `Lỗi server với status ${result.status}`}`);
    }
}
async function handleSellerDeleteProduct(eventTarget) { // Nhận eventTarget
    const productId = eventTarget.dataset.productId;
    const storeId = eventTarget.dataset.storeId; // Lấy storeId từ data attribute

    const userRole = getUserRole();
    if (!isLoggedIn() || userRole !== 'SELLER') { // Chỉ SELLER (chủ sở hữu, backend xác thực)
        alert("Bạn không có quyền thực hiện hành động này.");
        return;
    }

    if (!storeId) {
        alert("Lỗi: Không tìm thấy thông tin cửa hàng (Store ID) để thực hiện hành động này trên sản phẩm.");
        return;
    }

    if (!confirm(`XÁC NHẬN XÓA VĨNH VIỄN sản phẩm này (ID: ${productId})?\n\nHành động này KHÔNG THỂ hoàn tác!`)) {
        return;
    }

    const headers = { 'X-Store-Id': storeId }; // Chuẩn bị header
    // Đối với DELETE, body thường là null. Nếu backend của bạn yêu cầu body cụ thể, hãy điều chỉnh.
    const result = await callApi(PRODUCT_API_BASE_URL, `/products/${productId}`, 'DELETE', null, true, false, headers);

    if (result.ok || result.status === 204) {
        alert(`Sản phẩm (ID: ${productId}) của bạn đã được xóa vĩnh viễn thành công!`);
        window.location.href = 'products.html'; // Hoặc trang quản lý sản phẩm của seller
    } else {
        alert(`Lỗi khi xóa sản phẩm: ${result.data?.message || result.error || `Lỗi server với status ${result.status}`}`);
    }
}

async function handleHardDeleteProduct(productId) {
    if (!isLoggedIn() || getUserRole() !== 'ADMIN') {
        alert("Bạn không có quyền thực hiện hành động này.");
        return;
    }
    if (!confirm(`XÁC NHẬN XÓA HOÀN TOÀN sản phẩm này (ID: ${productId}) khỏi cơ sở dữ liệu?\n\nHành động này KHÔNG THỂ hoàn tác!`)) {
        return;
    }
    // Body là '1' (raw text) theo Postman (image_4bef8d.png). Nếu API DELETE không cần body, truyền null.
    const bodyForDelete = '1'; // Hoặc null

    const result = await callApi(PRODUCT_API_BASE_URL, `/products/${productId}`, 'DELETE', bodyForDelete, true);

    if (result.ok || result.status === 204) { // 204 No Content cũng là thành công cho DELETE
        alert(`Sản phẩm (ID: ${productId}) đã được xóa hoàn toàn thành công!`);
        window.location.href = 'products.html'; // Chuyển về trang danh sách sản phẩm
    } else {
        alert(`Lỗi khi xóa hoàn toàn sản phẩm: ${result.data?.message || result.error || `Lỗi server với status ${result.status}`}`);
    }
}

// Hàm trợ giúp (nếu chưa có hoặc cần cập nhật)
function getCurrentProductListContainerId() {
    if (document.getElementById('product-grid-home')) return 'product-grid-home';
    if (document.getElementById('product-grid-all')) return 'product-grid-all';
    return null;
}
async function handleClearCart(confirmAction = true) {
    if (!isLoggedIn()) {
        alert("Bạn cần đăng nhập để thực hiện hành động này.");
        window.location.href = 'login.html'; // Thêm điều hướng nếu chưa đăng nhập
        return;
    }

    if (confirmAction && !confirm('Bạn có chắc chắn muốn xóa TOÀN BỘ sản phẩm khỏi giỏ hàng không? Hành động này không thể hoàn tác.')) {
        return;
    }

    console.log("handleClearCart: Token đang sử dụng:", getToken());
    console.log("handleClearCart: Đang gọi API DELETE /my-cart để xóa hết giỏ hàng...");

    const result = await callApi(CART_API_BASE_URL, '/my-cart', 'DELETE', null, true);

    if (result.ok || result.status === 204) {
        alert('Đã xóa toàn bộ sản phẩm khỏi giỏ hàng thành công!');
        console.log("handleClearCart: Xóa hết giỏ hàng thành công.");
        await fetchCartData();
    } else {
        let errorMessage = result.data?.message || result.error || `Lỗi server với status ${result.status}`;
        alert(`Lỗi khi xóa hết giỏ hàng: ${errorMessage}`);
        console.error("handleClearCart Error:", result);

        if (result.status === 401 || result.status === 403) {
            console.warn("Token không hợp lệ hoặc hết hạn khi xóa giỏ hàng. Đăng xuất người dùng.");
            handleLogout(); // Tự động đăng xuất nếu lỗi là 401/403
        }
    }
}
async function handleCreateOrderWithDetails(shippingAddressData, billingAddressData, paymentMethodData) {
    if (!isLoggedIn()) {
        alert("Bạn cần đăng nhập để đặt hàng.");
        window.location.href = 'login.html';
        return;
    }

    // Kiểm tra lại giỏ hàng một lần nữa ở đây là tốt
    const currentCart = await fetchCartData(); // Hàm này cần trả về { items: [], grandTotal: ..., ... }
    if (!currentCart || !currentCart.items || currentCart.items.length === 0) {
        alert("Giỏ hàng của bạn đang trống hoặc đã có lỗi xảy ra. Không thể đặt hàng.");
        window.location.href = 'cart.html'; // Quay lại giỏ hàng
        return;
    }

    const orderRequestBody = {
        shippingAddress: shippingAddressData,
        billingAddress: billingAddressData,
        paymentMethod: paymentMethodData
    };

    console.log("handleCreateOrderWithDetails: Chuẩn bị tạo đơn hàng với body:", JSON.stringify(orderRequestBody, null, 2));

    const result = await callApi(
        ORDER_API_BASE_URL,
        '/orders', // Endpoint tạo đơn hàng
        'POST',
        orderRequestBody,
        true // Yêu cầu xác thực
    );

    // Log toàn bộ kết quả để debug nếu cần
    console.log("handleCreateOrderWithDetails: Kết quả từ callApi:", JSON.stringify(result, null, 2));

    let createdOrder = null;
    // Ưu tiên kiểm tra cấu trúc response đã xác định từ log (result.data.result.id)
    // HOẶC backend trả về toàn bộ chi tiết đơn hàng trong result.data.result hoặc result.data
    if (result.ok && result.status === 201) {
        if (result.data?.result && typeof result.data.result === 'object' && result.data.result.id) {
            // Backend trả về chi tiết đơn hàng trong trường "result"
            createdOrder = result.data.result;
            console.log("handleCreateOrderWithDetails: Đơn hàng đã tạo (từ result.data.result, đầy đủ chi tiết):", createdOrder);
        } else if (result.data && typeof result.data === 'object' && result.data.id) {
            // Backend trả về chi tiết đơn hàng trực tiếp trong result.data
            createdOrder = result.data;
            console.log("handleCreateOrderWithDetails: Đơn hàng đã tạo (từ result.data trực tiếp, đầy đủ chi tiết):", createdOrder);
        }
    }

    if (createdOrder && createdOrder.id) { // Đảm bảo createdOrder có giá trị và có id
        alert(`Đặt hàng thành công! Mã đơn hàng của bạn là: ${createdOrder.id}`);

        // LƯU CHI TIẾT ĐƠN HÀNG VÀO SESSIONSTORAGE
        try {
            sessionStorage.setItem('newlyCreatedOrderDetails', JSON.stringify(createdOrder));
            console.log("Đã lưu chi tiết đơn hàng vào sessionStorage.");
        } catch (e) {
            console.error("Lỗi khi lưu chi tiết đơn hàng vào sessionStorage:", e);
            // Nếu không lưu được, trang order-detail.html sẽ phải fetch lại từ API
        }

        // Xóa giỏ hàng sau khi đặt hàng thành công
        await handleClearCart(false); // Truyền false để handleClearCart không hiện confirm dialog

        // Chuyển hướng đến trang chi tiết đơn hàng vừa tạo
        window.location.href = `order-detail.html?id=${createdOrder.id}`;

    } else {
        // Xử lý lỗi hoặc các trường hợp phản hồi không mong đợi
        let errorMessage = "Lỗi không xác định khi đặt hàng.";
        if (!result.ok) { // Ưu tiên lỗi HTTP trước
            errorMessage = `Lỗi từ server (Status: ${result.status}). ${result.data?.message || result.error || ''}`.trim();
        } else if (result.status === 201 && !createdOrder) { // Status 201 nhưng data không đúng cấu trúc
            errorMessage = "Đặt hàng có vẻ thành công nhưng phản hồi từ server không đúng định dạng mong đợi chứa chi tiết đơn hàng.";
            console.error("handleCreateOrderWithDetails: Phản hồi không mong đợi (Status 201, thiếu chi tiết đơn hàng) từ API tạo đơn hàng:", result.data);
        } else if (result.data?.message) {
            errorMessage = result.data.message;
        } else if (result.error) {
            errorMessage = result.error;
        }

        alert(`Lỗi khi đặt hàng: ${errorMessage}`);
        console.error("handleCreateOrderWithDetails Error Object:", result); // Log toàn bộ object result để debug

        // Kích hoạt lại nút submit trên form checkout nếu có lỗi để người dùng thử lại
        const checkoutFormEl = document.getElementById('checkoutForm');
        if (checkoutFormEl) {
            const submitButton = checkoutFormEl.querySelector('button[type="submit"]');
            if (submitButton) submitButton.disabled = false;
        }
    }
}
function renderOrderDetailsOnPage(order, contentEl, orderIdForTitleOverride = null) {
    if (!order || !order.id) {
        if (contentEl) contentEl.innerHTML = `<p class="error-message">Dữ liệu đơn hàng không hợp lệ hoặc thiếu ID.</p>`;
        console.error("renderOrderDetailsOnPage: Dữ liệu đơn hàng không hợp lệ hoặc thiếu ID.", order);
        return;
    }
    if (!contentEl) {
        console.error("renderOrderDetailsOnPage: contentEl không được cung cấp.");
        return;
    }

    const displayOrderId = orderIdForTitleOverride || order.id;
    document.title = `Đơn hàng #${displayOrderId} - HyperBuy`;

    const orderDate = order.createdAt ? new Date(order.createdAt).toLocaleDateString('vi-VN', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    }) : 'N/A';

    // Đảm bảo totalAmount được parse chính xác trước khi định dạng
    const total = (parseFloat(order.totalAmount) || 0).toLocaleString('vi-VN', { style: 'currency', currency: 'VND' });

    let itemsHtml = '<ul class="order-items-list-detail">';

    if (order.items && order.items.length > 0) {
        order.items.forEach(item => {
            // Ghi log chi tiết từng item để dễ dàng debug
            console.log("Dữ liệu item trong chi tiết đơn hàng:", JSON.stringify(item, null, 2));

            const productName = item.productName || 'Sản phẩm không rõ';
            const imageUrlFromApi = item.imageUrl;
            let resolvedProductImageUrlForOrder = `https://placehold.co/50x50/EFEFEF/AAAAAA&text=${encodeURIComponent(productName.substring(0, 10))}`; // Ảnh mặc định

            // Log giá trị imageUrl gốc từ API
            console.log(`Ảnh gốc cho sản phẩm '${productName}':`, imageUrlFromApi);

            if (imageUrlFromApi) {
                if (imageUrlFromApi.startsWith('http://') || imageUrlFromApi.startsWith('https://')) {
                    if (imageUrlFromApi.startsWith('http://productservice')) {
                        const fileName = imageUrlFromApi.substring(imageUrlFromApi.lastIndexOf('/') + 1);
                        resolvedProductImageUrlForOrder = `${PRODUCT_IMAGE_BASE_URL.replace(/\/$/, '')}/product-images/${fileName}`;
                    } else if (imageUrlFromApi.startsWith('http://localhost:8081')) {
                        try {
                            const urlObject = new URL(imageUrlFromApi);
                            const pathName = urlObject.pathname;
                            const fileName = pathName.substring(pathName.lastIndexOf('/') + 1);

                            if (pathName.includes('/product-images/')) {
                                resolvedProductImageUrlForOrder = imageUrlFromApi.replace('http://localhost:8081', PRODUCT_IMAGE_BASE_URL);
                            } else {
                                resolvedProductImageUrlForOrder = `${PRODUCT_IMAGE_BASE_URL.replace(/\/$/, '')}/product-images/${fileName}`;
                            }
                        } catch (e) {
                            console.error("Lỗi phân tích URL từ localhost:8081:", imageUrlFromApi, e);
                            // Fallback về ảnh placeholder nếu URL không hợp lệ
                            resolvedProductImageUrlForOrder = `https://placehold.co/50x50/EFEFEF/AAAAAA&text=URL Lỗi`;
                        }
                    } else {
                        resolvedProductImageUrlForOrder = imageUrlFromApi;
                    }
                } else if (imageUrlFromApi.startsWith('/')) {
                    resolvedProductImageUrlForOrder = `${PRODUCT_IMAGE_BASE_URL}${imageUrlFromApi}`;
                } else { // Chỉ là tên file
                    resolvedProductImageUrlForOrder = `${PRODUCT_IMAGE_BASE_URL.replace(/\/$/, '')}/product-images/${imageUrlFromApi}`;
                }
            }
            // Log URL ảnh đã được xử lý
            console.log(`Đường dẫn ảnh ĐÃ XỬ LÝ (Chi tiết đơn hàng) cho '${productName}':`, resolvedProductImageUrlForOrder);

            // Xử lý giá sản phẩm
            const priceValue = parseFloat(item.priceAtCreation); // Ưu tiên priceAtCreation
            const displayItemPrice = (!isNaN(priceValue) ? priceValue : 0).toLocaleString('vi-VN', { style: 'currency', currency: 'VND' });

            // Log giá trị giá được sử dụng
            console.log(`Giá trị item.priceAtCreation cho '${productName}':`, item.priceAtCreation);
            console.log(`Giá sẽ hiển thị cho '${productName}':`, displayItemPrice);


            itemsHtml += `
                <li class="order-item-detail-entry">
                    <img src="${resolvedProductImageUrlForOrder}" alt="${encodeURIComponent(productName)}"
                         class="order-item-image-small"
                         onerror="this.onerror=null; this.src='https://placehold.co/50x50/EEEEEE/AAAAAA&text=Ảnh Lỗi!';">
                    <div class="order-item-info">
                        <span class="order-item-name">${productName}</span>
                        <span class="order-item-quantity">Số lượng: ${item.quantity || 1}</span>
                        <span class="order-item-price">Giá: ${(parseFloat(item.price) || 0).toLocaleString('vi-VN', { style: 'currency', currency: 'VND' })}</span>
                    </div>
                </li>
            `;
        });
    } else {
        itemsHtml += '<li>Không có sản phẩm nào trong đơn hàng này.</li>';
    }
    itemsHtml += '</ul>';

    const formatAddress = (addr) => {
        if (!addr) return 'N/A';
        const addressParts = [];
        if (addr.addressLine1) addressParts.push(addr.addressLine1);
        if (addr.addressLine2) addressParts.push(addr.addressLine2);
        if (addr.city) addressParts.push(addr.city);
        if (addr.postalCode) addressParts.push(addr.postalCode);
        if (addr.country) addressParts.push(addr.country);
        const formattedAddress = addressParts.join(', ').replace(/,\s*$/, "").replace(/^,\s*/, "");
        return formattedAddress || 'N/A'; // Trả về N/A nếu kết quả là chuỗi rỗng
    };

    contentEl.innerHTML = `
        <div class="order-detail-card">
            <div class="order-detail-header">
                <h3>Đơn hàng #${order.id}</h3>
                <p><strong>Ngày đặt:</strong> ${orderDate}</p>
                <p><strong>Trạng thái:</strong> <span class="order-status-${(order.orderStatus || 'unknown').toLowerCase()}">${order.orderStatus || 'N/A'}</span></p>
                <p><strong>Khách hàng:</strong> ${order.userId || 'N/A'}</p>
                <p><strong>Tổng tiền:</strong> <span class="order-grand-total">${total}</span></p>
            </div>
            <div class="order-section">
                <h4>Thông tin thanh toán</h4>
                <p><strong>Phương thức:</strong> ${order.paymentMethod || 'N/A'}</p>
                <p><strong>Mã giao dịch:</strong> ${order.paymentTransactionId || 'Chưa có / COD'}</p>
            </div>
            <div class="order-section">
                <h4>Địa chỉ giao hàng</h4>
                <p>${formatAddress(order.shippingAddress)}</p>
            </div>
            <div class="order-section">
                <h4>Địa chỉ thanh toán</h4>
                <p>${formatAddress(order.billingAddress)}</p>
            </div>
            <div class="order-section">
                <h4>Các sản phẩm trong đơn</h4>
                ${itemsHtml}
            </div>
            <div style="margin-top: 20px;">
                <a href="my-orders.html" class="btn btn-secondary btn-sm">Quay lại danh sách đơn hàng</a>
            </div>
        </div>
    `;
}
async function loadMyOrders() {
    const ordersListEl = document.getElementById('my-orders-list');
    if (!ordersListEl) {
        console.error("Element with ID 'my-orders-list' not found.");
        return;
    }

    if (!isLoggedIn()) {
        ordersListEl.innerHTML = '<p>Bạn cần <a href="login.html">đăng nhập</a> để xem đơn hàng.</p>';
        return;
    }

    try {
        ordersListEl.innerHTML = '<p>Đang tải danh sách đơn hàng...</p>';
        // Gọi API
        const result = await callApi(ORDER_API_BASE_URL, '/orders/my-orders', 'GET', null, true);

        // Ghi log kết quả API để kiểm tra
        console.log("loadMyOrders API result:", JSON.stringify(result, null, 2));

        // Kiểm tra kết quả API:
        // API trả về mảng đơn hàng trực tiếp trong result.data (dựa trên image_6ea4fa.png)
        if (!result.ok || !Array.isArray(result.data)) {
            let errorMessage = 'Không thể tải danh sách đơn hàng. Dữ liệu không hợp lệ từ API.';
            if (result.data && result.data.message) { // Nếu API có trả về message lỗi cụ thể
                errorMessage = result.data.message;
            } else if (result.error) {
                errorMessage = result.error;
            } else if (!result.ok) {
                errorMessage = `Lỗi API với status ${result.status}.`;
            }
            console.error("Error fetching or parsing orders:", errorMessage, result);
            throw new Error(errorMessage); // Ném lỗi để catch xử lý chung
        }

        const orders = result.data; // orders bây giờ là mảng đơn hàng

        if (orders.length === 0) {
            ordersListEl.innerHTML = '<p>Bạn chưa có đơn hàng nào.</p>';
            return;
        }

        ordersListEl.innerHTML = ''; // Xóa thông báo "Đang tải..."

        // Sắp xếp đơn hàng theo ngày tạo (mới nhất lên đầu)
        // Sử dụng order.orderDate từ Postman, fallback sang order.createdAt nếu có
        orders.sort((a, b) => {
            const dateA = new Date(a.orderDate || a.createdAt || 0);
            const dateB = new Date(b.orderDate || b.createdAt || 0);
            return dateB - dateA; // Sắp xếp giảm dần (mới nhất trước)
        });

        const ul = document.createElement('ul');
        ul.className = 'orders-list'; // Class cho CSS styling (nếu có)

        orders.forEach(order => {
            const li = document.createElement('li');
            li.className = 'order-list-item'; // Class cho CSS styling (nếu có)

            // Sử dụng trường 'orderDate' từ Postman, nếu không có thì dùng 'createdAt'
            const orderDateField = order.orderDate || order.createdAt;
            const orderDateFormatted = orderDateField ? new Date(orderDateField).toLocaleDateString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            }) : 'N/A';

            const total = (parseFloat(order.totalAmount) || 0).toLocaleString('vi-VN', {
                style: 'currency',
                currency: 'VND'
            });

            // Sử dụng trường 'status' từ Postman, nếu không có thì dùng 'orderStatus'
            const orderStatusDisplay = order.status || order.orderStatus || 'N/A';

            li.innerHTML = `
                <a href="order-detail.html?id=${order.id}" class="order-link">
                    <div class="order-summary">
                        <span class="order-id">Mã đơn: #${order.id}</span>
                        <span class="order-date">Ngày đặt: ${orderDateFormatted}</span>
                    </div>
                    <div class="order-details-preview">
                        <span class="order-status">Trạng thái: ${orderStatusDisplay}</span>
                        <span class="order-total">Tổng tiền: ${total}</span>
                    </div>
                </a>
            `;
            ul.appendChild(li);
        });

        ordersListEl.appendChild(ul);

    } catch (error) {
        console.error("loadMyOrders error caught:", error); // Ghi log lỗi ra console
        ordersListEl.innerHTML = `<p class="error-message">Lỗi tải danh sách đơn hàng: ${error.message}</p>`;
    }
}
async function loadOrderDetail(orderId) {
    const contentEl = document.getElementById('order-detail-content');
    if (!contentEl) {
        console.warn("loadOrderDetail: Element #order-detail-content không tìm thấy.");
        return;
    }

    if (!isLoggedIn()) {
        contentEl.innerHTML = '<p>Bạn cần <a href="login.html">đăng nhập</a> để xem chi tiết đơn hàng.</p>';
        return;
    }

    contentEl.innerHTML = `<p>Đang tải chi tiết đơn hàng #${orderId}...</p>`;
    const result = await callApi(ORDER_API_BASE_URL, `/orders/${orderId}`, 'GET', null, true);

    console.log(`loadOrderDetail (API Fetch for ${orderId}): API response:`, JSON.stringify(result, null, 2));

    // Sửa: Kiểm tra result.data thay vì result.data.result
    if (result.ok && result.data) {
        const orderFromApi = result.data;
        renderOrderDetailsOnPage(orderFromApi, contentEl, orderId);
    } else {
        contentEl.innerHTML = `<p class="error-message">Lỗi tải chi tiết đơn hàng: ${result.data?.message || result.error || `Không tìm thấy đơn hàng #${orderId}`}</p>`;
    }
}
// --- Notifications ---

/**
 * Cập nhật giao diện người dùng cho chuông thông báo và danh sách dropdown.
 * @param {Array | null} notifications - Mảng các đối tượng thông báo hoặc null.
 */
function updateNotificationUI(notifications) {
    const bellContainer = document.getElementById('nav-notification-bell');
    const countEl = document.getElementById('notification-count');
    const listEl = document.getElementById('notification-list-items');
    const dropdown = document.getElementById('notification-dropdown'); // Lấy dropdown

    if (!bellContainer || !countEl || !listEl || !dropdown) {
        console.warn("Các phần tử UI thông báo không tìm thấy.");
        return;
    }

    if (!isLoggedIn()) {
        bellContainer.style.display = 'none';
        return;
    }

    bellContainer.style.display = 'inline-block'; // Or 'flex' or 'block'

    if (!notifications || notifications.length === 0) {
        countEl.textContent = '';
        countEl.style.display = 'none';
        listEl.innerHTML = '<li><a class="dropdown-item-notif" href="#">Không có thông báo nào.</a></li>';
        return;
    }
    // Sắp xếp: chưa đọc lên trước, sau đó theo thời gian mới nhất
    notifications.sort((a, b) => {
        const readA = a.read || a.isRead;
        const readB = b.read || b.isRead;
        if (readA !== readB) {
            return readA ? 1 : -1;
        }
        return new Date(b.createdAt) - new Date(a.createdAt);
    });


    const unreadNotifications = notifications.filter(n => !(n.read || n.isRead));
    const unreadCount = unreadNotifications.length;

    if (unreadCount > 0) {
        countEl.textContent = unreadCount > 9 ? '9+' : unreadCount;
        countEl.style.display = 'inline-block';
    } else {
        countEl.textContent = '';
        countEl.style.display = 'none';
    }

    listEl.innerHTML = ''; // Xóa danh sách cũ

    notifications.slice(0, 5).forEach(notif => { // Chỉ hiển thị 5 thông báo gần nhất trong dropdown
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.className = 'dropdown-item-notif';
        a.href = notif.link || '#';
        a.dataset.id = notif.id; // Quan trọng để đánh dấu đã đọc

        const isRead = notif.read || notif.isRead;
        if (!isRead) {
            // a.classList.add('unread'); // Không cần class unread nữa nếu dùng fw-bold
        }

        const message = notif.message || 'Nội dung thông báo không có.';
        // Định dạng thời gian ngắn gọn hơn cho dropdown
        const time = notif.createdAt ? new Date(notif.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) : '';

        a.innerHTML = `
            <div class="notif-item-content">
                <span class="notif-message ${isRead ? '' : 'fw-bold'}">${message.substring(0, 45)}${message.length > 45 ? '...' : ''}</span>
                <small class="notif-time">${time}</small>
            </div>
            ${!isRead ? `<button class="btn btn-sm mark-as-read-btn" data-id="${notif.id}" title="Đánh dấu đã đọc" style="/* CSS cho nút này đã ở trên */">✓</button>` : ''}
        `;
        li.appendChild(a);
        listEl.appendChild(li);
    });
}
/**
 * Lấy danh sách thông báo cho người dùng hiện tại.
 * **Lưu ý:** API endpoint '/notifications' được giả định. Bạn có thể cần thay đổi nó
 * thành '/notifications/my-notifications' hoặc endpoint chính xác từ backend của bạn.
 */
async function fetchMyNotifications() {
    if (!isLoggedIn()) {
        updateNotificationUI(null);
        return null;
    }

    const myUserId = localStorage.getItem('currentUserId'); // Lấy userId đã lưu

    if (!myUserId) {
        console.error("fetchMyNotifications: Không tìm thấy User ID của người dùng hiện tại trong localStorage.");
        updateNotificationUI(null);
        return null;
    }

    const endpoint = `/notifications/${myUserId}`; // Endpoint với userId cụ thể
    console.log("fetchMyNotifications: Calling API: " + NOTIFICATION_API_BASE_URL + endpoint);

    const result = await callApi(NOTIFICATION_API_BASE_URL, endpoint, 'GET', null, true);
    console.log(`fetchMyNotifications response for user ${myUserId}:`, JSON.stringify(result, null, 2));


    let notificationsArray = null;
    if (result.ok && result.data) {
        if (Array.isArray(result.data.result)) { // API trả về {"result": [array]}
            notificationsArray = result.data.result;
        } else if (Array.isArray(result.data.content)) { // Dự phòng cho cấu trúc phân trang
            notificationsArray = result.data.content;
        } else if (Array.isArray(result.data)) { // Dự phòng cho mảng trực tiếp
            notificationsArray = result.data;
        }
    }

    if (notificationsArray) {
        updateNotificationUI(notificationsArray);
        return notificationsArray;
    } else {
        if (result.status !== 404 && result.ok === false) {
             console.error("Lỗi khi tải thông báo:", result.data?.message || result.error || `Status: ${result.status}`);
        }
        updateNotificationUI(null);
        return null;
    }
}


async function markNotificationAsRead(notificationId) {
    if (!isLoggedIn() || !notificationId) return;

    // Dựa trên image_d99857.png: PATCH /notifications/{id}/read
    const result = await callApi(NOTIFICATION_API_BASE_URL, `/notifications/${notificationId}/read`, 'PATCH', null, true);

    if (result.ok) {
        console.log(`Thông báo ${notificationId} đã được đánh dấu là đã đọc.`);
        await fetchMyNotifications(); // Tải lại để cập nhật UI
    } else {
        alert(`Lỗi đánh dấu đã đọc: ${result.data?.message || result.error}`);
    }
}


async function fetchNotificationById(notificationId) {
    if (!isLoggedIn() || !notificationId) return;
    const result = await callApi(NOTIFICATION_API_BASE_URL, `/notifications/${notificationId}`, 'GET', null, true);
    if (result.ok) {
        return result.data;
    } else {
        console.error(`Lỗi tải thông báo ${notificationId}:`, result.data?.message || result.error);
        return null;
    }
}
async function sendAdminNotification(event) {
    event.preventDefault();
    const form = event.target;
    const msgEls = { success: document.getElementById('send-notification-success-message'), error: document.getElementById('send-notification-error-message') };
    Object.values(msgEls).forEach(el => { if(el) { el.style.display='none'; el.textContent=''; } });

    const userId = form.userId.value.trim();
    const message = form.message.value.trim();

    if (!userId || !message) {
        if (msgEls.error) { msgEls.error.textContent = 'Lỗi: Vui lòng điền đầy đủ User ID và nội dung thông báo.'; msgEls.error.style.display = 'block'; }
        return;
    }


    const notificationData = {
        userId: userId,
        message: message
    };

    const result = await callApi(NOTIFICATION_API_BASE_URL, '/notifications/admin/send', 'POST', notificationData, true);

    if (result.ok) {
        if(msgEls.success) { msgEls.success.textContent='Gửi thông báo thành công!'; msgEls.success.style.display='block'; }
        form.reset();
    } else {
        if (msgEls.error) { msgEls.error.textContent = `Lỗi: ${result.data?.message || result.error || 'Gửi thất bại'}`; msgEls.error.style.display = 'block'; }
    }
}

async function loadPendingSellerRequests() {
    const listEl = document.getElementById('seller-requests-list');
    const loadingEl = document.getElementById('admin-loading-requests');
    const errorEl = document.getElementById('admin-error-requests');

    if (!listEl || !loadingEl || !errorEl) {
        console.error("Các phần tử admin không tìm thấy.");
        return;
    }

    if (getUserRole() !== 'ADMIN') {
        loadingEl.textContent = 'Bạn không có quyền truy cập chức năng này.';
        errorEl.style.display = 'none';
        listEl.style.display = 'none';
        return;
    }

    loadingEl.style.display = 'block';
    errorEl.style.display = 'none';
    listEl.innerHTML = '';

    // SỬ DỤNG ENDPOINT THỰC TẾ: /users/seller-requests
    const result = await callApi(USER_API_BASE_URL, '/users/seller-requests', 'GET', null, true);

    loadingEl.style.display = 'none';

    if (result.ok && Array.isArray(result.data)) {
        const requests = result.data;
        if (requests.length === 0) {
            listEl.innerHTML = '<li>Không có yêu cầu nào đang chờ duyệt.</li>';
        } else {
            requests.forEach(req => {

                const userId = req.userId; // Cần có userId để duyệt
                const li = document.createElement('li');
                li.className = 'admin-request-item';
                li.innerHTML = `
                    <div class="request-info">
                        <strong>User:</strong> ${req.username || 'N/A'} (ID: ${userId}) <br>
                        <strong>Tên Cửa Hàng:</strong> ${req.storeName || 'N/A'} <br>
                        <strong>GPKD:</strong> ${req.businessLicense || 'N/A'} <br>
                        <strong>Ngày Yêu Cầu:</strong> ${req.requestDate ? new Date(req.requestDate).toLocaleDateString('vi-VN') : 'N/A'}
                    </div>
                    <div class="request-actions">
                        <button class="btn btn-success btn-sm btn-approve-request" data-user-id="${userId}">Chấp Thuận</button>
                        <button class="btn btn-danger btn-sm btn-reject-request" data-user-id="${userId}">Từ Chối</button>
                    </div>
                `;
                listEl.appendChild(li);
            });
        }
    } else {
        errorEl.textContent = `Lỗi tải yêu cầu: ${result.data?.message || result.error || 'Lỗi không xác định.'}`;
        errorEl.style.display = 'block';
    }
}

async function handleApproveRequest(userId) {
    if (!confirm(`Bạn có chắc muốn CHẤP THUẬN yêu cầu cho User ID: ${userId}?`)) return;

    const result = await callApi(USER_API_BASE_URL, `/users/approve-seller/${userId}`, 'POST', null, true); // Không cần body theo hình

    if (result.ok) {
        alert('Đã chấp thuận yêu cầu thành công!');
        await loadPendingSellerRequests(); // Tải lại danh sách
    } else {
        alert(`Lỗi chấp thuận: ${result.data?.message || result.error}`);
    }
}
async function openSellerModal(userId) { // <<< THAY ĐỔI TÊN THAM SỐ Ở ĐÂY
    const modal = document.getElementById('sellerInfoModal');
    if (!modal) {
        console.error("Modal #sellerInfoModal không tìm thấy!");
        alert("Không thể mở thông tin cửa hàng.");
        return;
    }

    // Lấy các element trong modal (đảm bảo các ID này tồn tại trong HTML của bạn)
    const storeNameEl = document.getElementById('modal-seller-store-name');
    const ownerNameEl = document.getElementById('modal-seller-owner-name');
    const usernameEl = document.getElementById('modal-seller-username');
    const emailEl = document.getElementById('modal-seller-email');
    const licenseEl = document.getElementById('modal-seller-license');
    const productsEl = document.getElementById('modal-seller-products');

    // Hiển thị modal và trạng thái đang tải
    if (storeNameEl) storeNameEl.textContent = 'Đang tải...';
    if (ownerNameEl) ownerNameEl.textContent = 'Đang tải...';
    if (usernameEl) usernameEl.textContent = 'Đang tải...';
    if (emailEl) emailEl.textContent = 'Đang tải...';
    if (licenseEl) licenseEl.textContent = 'Đang tải...';
    if (productsEl) productsEl.innerHTML = '<p>Đang tải sản phẩm...</p>';
    modal.style.display = 'block';

    // Gọi API lấy thông tin cửa hàng của người bán có userId này
    const result = await callApi(USER_API_BASE_URL, `/users/${userId}/store`, 'GET', null, true);

    if (result.ok && result.data && result.data.result) {
        const storeData = result.data.result; // storeData.userId sẽ là userId của người bán

        // Điền thông tin cửa hàng
        if (storeNameEl) storeNameEl.textContent = storeData.storeName || 'N/A';
        if (ownerNameEl) ownerNameEl.textContent = storeData.name || 'N/A'; // Giả sử API trả về tên người bán trong storeData.name
        if (usernameEl) usernameEl.textContent = storeData.username || 'N/A';
        if (emailEl) emailEl.textContent = storeData.email || 'N/A';
        if (licenseEl) licenseEl.textContent = storeData.businessLicense || 'N/A';

        // Xử lý và hiển thị danh sách sản phẩm của cửa hàng
        if (productsEl) {
            productsEl.innerHTML = '';
            const productList = storeData.products;
            if (productList && Array.isArray(productList) && productList.length > 0) {
                productList.forEach(p => {
                    let imgUrl = p.imageUrl || `https://placehold.co/150x100/EFEFEF/AAAAAA&text=Ảnh`;
                    // Xử lý imgUrl (thay thế localhost, productservice bằng PRODUCT_IMAGE_BASE_URL)
                    if (imgUrl.startsWith('http://productservice')) { // Kiểm tra cụ thể cho productservice
                        imgUrl = imgUrl.replace(/^http:\/\/productservice:\d+/, PRODUCT_IMAGE_BASE_URL);
                    } else if (imgUrl.startsWith('http://localhost:8081')) {
                        imgUrl = imgUrl.replace('http://localhost:8081', PRODUCT_IMAGE_BASE_URL);
                    } else if (!imgUrl.startsWith('http://') && !imgUrl.startsWith('https://') && imgUrl.includes('/')) {
                         // Nếu là đường dẫn tương đối như "/product-images/..."
                         imgUrl = `${PRODUCT_IMAGE_BASE_URL}${imgUrl}`;
                    } else if (!imgUrl.startsWith('http://') && !imgUrl.startsWith('https://') && !imgUrl.includes('/')) {
                         // Nếu chỉ là tên file (cần làm rõ đường dẫn chuẩn từ backend)
                         imgUrl = `${PRODUCT_IMAGE_BASE_URL}/product-images/${imgUrl}`; // Giả định
                    }


                    const productItemDiv = document.createElement('div');
                    productItemDiv.className = 'modal-product-item';
                    // ... (style và innerHTML cho productItemDiv như bạn đã có) ...
                    productItemDiv.innerHTML = `
                        <a href="product-detail.html?id=${p.id}" target="_blank" title="${p.name || ''}">
                           <img src="${imgUrl}" alt="${p.name || 'Sản phẩm'}" style="max-width: 100%; height: 100px; object-fit: cover; margin-bottom: 5px;"
                                onerror="this.onerror=null; this.src='https://placehold.co/150x100/EFEFEF/AAAAAA&text=Ảnh lỗi';">
                           <p style="font-size: 0.9em; margin-bottom: 5px; font-weight: bold; height: 3em; overflow: hidden; text-overflow: ellipsis;">${p.name || 'N/A'}</p>
                        </a>
                        <p style="font-size: 0.85em; color: #e44d26; font-weight: 500;">${(parseFloat(p.price) || 0).toLocaleString('vi-VN', {style: 'currency', currency: 'VND'})}</p>
                    `;
                    productsEl.appendChild(productItemDiv);
                });
            } else {
                productsEl.innerHTML = '<p>Cửa hàng này chưa có sản phẩm nào.</p>';
            }
        }
    } else {
        // Xử lý lỗi tải thông tin cửa hàng
        if (storeNameEl) storeNameEl.textContent = 'Lỗi tải dữ liệu';
        if (ownerNameEl) ownerNameEl.textContent = '';
        if (usernameEl) usernameEl.textContent = '';
        if (emailEl) emailEl.textContent = '';
        if (licenseEl) licenseEl.textContent = '';
        if (productsEl) productsEl.innerHTML = `<p class="error-message">Lỗi tải thông tin cửa hàng: ${result.data?.message || result.error || 'Không thể kết nối'}</p>`;
    }
}
function closeSellerModal() {
    const modal = document.getElementById('sellerInfoModal');
    if (modal) modal.style.display = 'none';
}
/**
 * Lấy thông tin người dùng hiện tại, sau đó lấy storeId và lưu vào localStorage.
 */
async function fetchAndStoreMyStoreId() {
    if (!isLoggedIn()) {
        localStorage.removeItem('userStoreId');
        return null;
    }
    const currentRole = getUserRole();
    const userId = localStorage.getItem('currentUserId');

    if (currentRole !== 'SELLER' || !userId) {
        localStorage.removeItem('userStoreId');
        return null;
    }
    
    const storeResult = await callApi(USER_API_BASE_URL, `/users/${userId}/store`, 'GET', null, true);
    if (storeResult.ok && storeResult.data?.result?.storeId) {
        const storeId = storeResult.data.result.storeId;
        localStorage.setItem('userStoreId', storeId);
        return storeId;
    }
    localStorage.removeItem('userStoreId'); // Xóa nếu không lấy được
    return null;
}
// ① Admin tạo voucher
async function handleCreateVoucher(event) {
    event.preventDefault();
    const form = event.target;
    const msgEls = {
        success: document.getElementById('voucher-success-message'),
        error: document.getElementById('voucher-error-message')
    };
    Object.values(msgEls).forEach(el => { if(el){el.style.display='none'; el.textContent='';} });

    if (getUserRole() !== 'ADMIN') {
        if (msgEls.error) { msgEls.error.textContent = 'Bạn không có quyền tạo voucher.'; msgEls.error.style.display = 'block'; }
        return;
    }

    const data = {
        code: form.code.value.trim(),
        discountValue: parseFloat(form.discountValue.value),
        discountType: form.discountType.value,
        quantity: parseInt(form.quantity.value, 10),
        startDate: form.startDate.value,
        endDate: form.endDate.value,
        status: form.status.value
    };

    const result = await callApi(VOUCHER_API_BASE_URL, '/vouchers', 'POST', data, true);

    if (result.ok) {
        if (msgEls.success) { msgEls.success.textContent = '✅ Tạo voucher thành công!'; msgEls.success.style.display = 'block'; }
        form.reset();
    } else {
        if (msgEls.error) { msgEls.error.textContent = `❌ Lỗi: ${result.data?.message || result.error}`; msgEls.error.style.display = 'block'; }
    }
}

// ② Xem danh sách voucher (ai cũng xem được)
async function loadAllVouchers() {
    const container = document.getElementById('voucher-list-container');
    if (!container) return;

    container.innerHTML = '<p>Đang tải danh sách voucher...</p>';

    const result = await callApi(VOUCHER_API_BASE_URL, '/vouchers', 'GET');
    if (result.ok && Array.isArray(result.data)) {
        if (result.data.length === 0) {
            container.innerHTML = '<p>Hiện chưa có voucher nào.</p>';
            return;
        }
        let html = '<table class="voucher-table"><tr><th>Mã</th><th>Giảm</th><th>Loại</th><th>Số lượng</th><th>Trạng thái</th></tr>';
        result.data.forEach(v => {
            html += `<tr>
                <td>${v.code}</td>
                <td>${v.discountValue}${v.discountType === 'PERCENT' ? '%' : '₫'}</td>
                <td>${v.discountType}</td>
                <td>${v.quantity ?? '-'}</td>
                <td>${v.status}</td>
            </tr>`;
        });
        html += '</table>';
        container.innerHTML = html;
    } else {
        container.innerHTML = `<p class="error-message">Lỗi tải voucher: ${result.data?.message || result.error}</p>`;
    }
}

// ③ Gửi voucher cho user (Admin)
async function handleIssueVoucher(event) {
    event.preventDefault();
    const form = event.target;
    const msgEls = {
        success: document.getElementById('issue-success-message'),
        error: document.getElementById('issue-error-message')
    };
    Object.values(msgEls).forEach(el => { if(el){el.style.display='none'; el.textContent='';} });

    if (getUserRole() !== 'ADMIN') {
        msgEls.error.textContent = 'Bạn không có quyền gửi voucher.';
        msgEls.error.style.display = 'block';
        return;
    }

    const userId = form.userId.value.trim();
    const voucherCode = form.voucherCode.value.trim();
    const endpoint = `/vouchers/issue/${userId}?code=${voucherCode}`;

    const result = await callApi(VOUCHER_API_BASE_URL, endpoint, 'POST', null, true);
    if (result.ok) {
        msgEls.success.textContent = '🎁 Gửi voucher thành công!';
        msgEls.success.style.display = 'block';
        form.reset();
    } else {
        msgEls.error.textContent = `❌ Lỗi: ${result.data?.message || result.error}`;
        msgEls.error.style.display = 'block';
    }
}

// ④ Xem danh sách voucher của user hiện tại
async function loadMyVouchers() {
    const container = document.getElementById('my-voucher-list');
    if (!container) return;
    if (!isLoggedIn()) {
        container.innerHTML = '<p>Bạn cần đăng nhập để xem voucher của mình.</p>';
        return;
    }

    const userId = localStorage.getItem('currentUserId');
    const result = await callApi(VOUCHER_API_BASE_URL, `/vouchers/user/${userId}`, 'GET', null, true);
    if (result.ok && Array.isArray(result.data)) {
        if (result.data.length === 0) {
            container.innerHTML = '<p>Bạn chưa có voucher nào.</p>';
            return;
        }
        let html = '<div class="voucher-grid">';
        result.data.forEach(vu => {
            const v = vu.voucher;
            html += `
                <div class="voucher-card">
                    <h3>${v.code}</h3>
                    <p>Giảm: ${v.discountValue}${v.discountType === 'PERCENT' ? '%' : '₫'}</p>
                    <p>HSD: ${v.endDate}</p>
                    <p>Trạng thái: ${v.status}</p>
                </div>`;
        });
        html += '</div>';
        container.innerHTML = html;
    } else {
        container.innerHTML = `<p class="error-message">Không thể tải voucher: ${result.data?.message || result.error}</p>`;
    }
}
// =======================================================================================
// START OF UPDATED DOMContentLoaded LISTENER
// =======================================================================================
document.addEventListener('DOMContentLoaded', async () => {
    // Phần khởi tạo chung ở đầu DOMContentLoaded
    const currentYearEl = document.getElementById('current-year');
    if (currentYearEl) currentYearEl.textContent = new Date().getFullYear();

    await loadCategoriesAndBuildMap(); // Tải danh mục trước

    // Các hàm này cần chạy sau loadProfileData và fetchAndStoreMyStoreId nếu có logic phụ thuộc
    // vào userRole hoặc userStoreId (ví dụ: updateNav)
    if (isLoggedIn()) {
        await loadProfileData();      
        await fetchAndStoreMyStoreId(); // Lấy storeId nếu là Seller
    }

    populateCategorySidebar(); // Điền sidebar sau khi có categoryMap
    updateNav(); // Cập nhật nav dựa trên trạng thái login và role
    setActiveNavLink(); // Đặt active link cho navigation

    // Tải dữ liệu giỏ hàng và thông báo sau khi các thông tin cơ bản đã sẵn sàng
    if (isLoggedIn()) {
        await fetchCartData();
        await fetchMyNotifications();
    } else {
        updateCartUI(null); // Đảm bảo UI giỏ hàng trống nếu chưa login
        updateNotificationUI(null); // Đảm bảo UI thông báo trống nếu chưa login
    }
    
    const page = window.location.pathname.split("/").pop() || "index.html";

    // --- LOGIC CHO CATEGORY SIDEBAR (Tách riêng ra để dễ quản lý) ---
    const hamburgerButtonCategory = document.getElementById('hamburger-menu-button');
    const categorySidebar = document.getElementById('category-sidebar');
    const closeSidebarButtonCategory = document.getElementById('close-sidebar-button');
    const sidebarOverlay = document.getElementById('sidebar-overlay');

    function openCategorySidebar() {
        if (categorySidebar) categorySidebar.classList.add('sidebar-visible');
        if (sidebarOverlay) {
            sidebarOverlay.style.display = 'block';
            requestAnimationFrame(() => { 
                sidebarOverlay.classList.add('active');
            });
        }
        document.body.classList.add('sidebar-open');
    }

    function closeCategorySidebar() {
        if (categorySidebar) categorySidebar.classList.remove('sidebar-visible');
        if (sidebarOverlay) {
            sidebarOverlay.classList.remove('active');
            setTimeout(() => {
                if (!sidebarOverlay.classList.contains('active')) {
                    sidebarOverlay.style.display = 'none';
                }
            }, 300); 
        }
        document.body.classList.remove('sidebar-open');
    }

    if (hamburgerButtonCategory) {
        hamburgerButtonCategory.addEventListener('click', (e) => {
            if (categorySidebar && categorySidebar.classList.contains('sidebar-visible')) {
                closeCategorySidebar();
            } else {
                openCategorySidebar();
            }
        });
    }

    if (closeSidebarButtonCategory) {
        closeSidebarButtonCategory.addEventListener('click', closeCategorySidebar);
    }

    if (sidebarOverlay) {
        sidebarOverlay.addEventListener('click', closeCategorySidebar);
    }
    
    if (categorySidebar) {
        const sidebarLinks = categorySidebar.querySelectorAll('#category-sidebar-list a');
        sidebarLinks.forEach(link => {
            link.addEventListener('click', closeCategorySidebar); 
        });
    }
    // --- KẾT THÚC LOGIC CATEGORY SIDEBAR ---


    // Event listeners chung (luôn chạy)
    const loginForm = document.getElementById('loginForm');
    if (loginForm) loginForm.addEventListener('submit', handleLogin);
    const registerForm = document.getElementById('registerForm');
    if (registerForm) registerForm.addEventListener('submit', handleRegister);
    const addProductForm = document.getElementById('addProductForm');
    if (addProductForm) addProductForm.addEventListener('submit', handleAddProduct);
    const sendNotificationForm = document.getElementById('sendNotificationForm');
    if (sendNotificationForm) sendNotificationForm.addEventListener('submit', sendAdminNotification);
    const logoutBtn = document.getElementById('nav-logout');
    if (logoutBtn) logoutBtn.addEventListener('click', (e) => { e.preventDefault(); handleLogout(); });


    // --- Logic cụ thể cho từng trang (Bắt đầu bằng IF) ---
    if ((page === 'index.html' || page === '') && document.getElementById('product-grid-home')) {
        loadProducts('product-grid-home', { size: 8 });
    }
    else if (page === 'admin.html') { 
        if (!isLoggedIn() || getUserRole() !== 'ADMIN') {
            const mainContent = document.getElementById('admin-main-content'); 
            if(mainContent) {
                 mainContent.innerHTML = `<p class="error-message" style="text-align:center; padding: 50px;">Bạn cần đăng nhập với quyền Admin để vào trang này.</p>`;
                 const adminNav = document.getElementById('admin-sub-nav');
                 if (adminNav) adminNav.style.display = 'none';
            } else {
                 const container = document.getElementById('seller-requests-section') || document.body;
                 container.innerHTML = `<h2>Yêu Cầu Seller</h2><p class="error-message">Bạn cần đăng nhập với quyền Admin để vào trang này.</p>`;
            }
        } else {
            // Code admin.js sẽ tự xử lý việc load request nếu admin.js được include và chạy.
            // Nếu loadPendingSellerRequests được gọi từ admin.js, không cần gọi lại ở đây.
            // Nếu bạn muốn nó chạy từ đây, bạn có thể gọi: await loadPendingSellerRequests();
            console.log("Đang ở trang admin và đã đăng nhập.");
        }
    }
    else if (page === 'profile.html') { 
        await displayProfileOnPage(); 
        
        const btnViewMyStore = document.getElementById('btn-view-my-store');
        if (btnViewMyStore) {
            btnViewMyStore.addEventListener('click', handleViewMyStore);
        }
        
        // Listener cho modal đăng ký bán hàng (nếu có)
        const sellerModal = document.getElementById('sellerRequestModal');
        const openBtn = document.getElementById('openSellerRequestModalBtn');
        const closeBtn = document.getElementById('closeSellerRequestModalBtn'); // Lấy nút đóng bằng ID mới
        const sellerForm = document.getElementById('sellerRequestForm');

        if (openBtn && sellerModal) { 
            openBtn.addEventListener('click', () => sellerModal.style.display = 'block'); 
        }
        if (closeBtn && sellerModal) { // Sử dụng ID 'closeSellerRequestModalBtn'
            closeBtn.addEventListener('click', () => sellerModal.style.display = 'none'); 
        }
        if (sellerForm) { 
            sellerForm.addEventListener('submit', handleSellerRegistrationRequest); 
        }
        // Listener đóng modal khi click ra ngoài đã được xử lý ở global event listeners bên dưới.
    }
    else if (page === 'products.html' && document.getElementById('product-grid-all')) {
        // Đảm bảo loadCategoriesAndBuildMap đã chạy ở đầu, chỉ cần truyền ID select
        const filterCategorySelect = document.getElementById('filter-categoryId');
        if (!filterCategorySelect.options.length <= 1) { // Nếu select chưa được populate
            await loadCategoriesAndBuildMap('filter-categoryId');
        }

        const filterForm = document.getElementById('filterForm');
        if (filterForm) {
            const urlParams = new URLSearchParams(window.location.search);
            let currentPage = 0;
            urlParams.forEach((value, key) => {
                const input = filterForm.elements[key];
                if (input) input.value = value;
                if (key === 'page') currentPage = parseInt(value, 10) || 0;
            });
            applyFiltersAndLoad(currentPage);
            filterForm.addEventListener('submit', (e) => { e.preventDefault(); applyFiltersAndLoad(0); });
            const resetBtn = document.getElementById('resetFiltersBtn');
            if (resetBtn) resetBtn.addEventListener('click', () => { filterForm.reset(); window.history.replaceState({}, '', window.location.pathname); applyFiltersAndLoad(0); });
        } else {
            loadProducts('product-grid-all', { page: 0 });
        }
    }
    else if (page === 'product-detail.html') {
        await loadProductDetail();
    }
    else if (page === 'add-product.html') {
        if (isLoggedIn() && (getUserRole() === 'ADMIN' || getUserRole() === 'SELLER')) {
            // Đảm bảo loadCategoriesAndBuildMap đã chạy ở đầu
            const productCategorySelect = document.getElementById('product-category-id');
            if (!productCategorySelect.options.length <= 1) {
                 await loadCategoriesAndBuildMap('product-category-id');
            }
            setupImagePreview('product-image-file', 'product-image-preview', 'add-file-chosen-text');
        } else {
            const formContainer = document.querySelector('section.form-container.add-product-form-container') || document.querySelector('main.container section.form-container');
            if (formContainer) formContainer.innerHTML = `<h2>Thêm Sản Phẩm</h2><p class="error-message">Bạn cần <a href="login.html">đăng nhập</a> với quyền Admin hoặc Seller để thực hiện chức năng này. <a href="index.html">Quay lại trang chủ</a>.</p>`;
        }
    }
    else if (page === 'edit-product.html') {
        const pageContainer = document.getElementById('edit-product-container'); 
        const editFormElement = document.getElementById('editProductForm');

        if (!pageContainer || !editFormElement) {
            console.error("Thiếu container hoặc form cho trang edit-product.");
            if(pageContainer) pageContainer.innerHTML = "<p class='error-message'>Lỗi cấu trúc trang.</p>";
            return;
        }
        
        editFormElement.style.display = 'none'; 
        pageContainer.style.display = 'block'; 

        if (isLoggedIn() && (getUserRole() === 'ADMIN' || getUserRole() === 'SELLER')) {
            const productId = new URLSearchParams(window.location.search).get('id');
            if (productId) {
                // loadProductForEdit sẽ tải categories nếu cần và xử lý hiển thị form/lỗi
                const canEdit = await loadProductForEdit(productId); 
                
                if (canEdit) { 
                    setupImagePreview('edit-product-image-file', 'new-product-image-preview', 'file-chosen-text'); 
                    if (!editFormElement.dataset.listenerAttached) {
                        editFormElement.addEventListener('submit', handleUpdateProduct);
                        editFormElement.dataset.listenerAttached = 'true';
                    }
                }
            } else { 
                pageContainer.innerHTML = `<h2>Chỉnh Sửa Sản Phẩm</h2><p class="error-message">ID sản phẩm không hợp lệ. <a href="products.html">Quay lại</a>.</p>`;
            }
        } else { 
            pageContainer.innerHTML = `<h2>Chỉnh Sửa Sản Phẩm</h2><p class="error-message">Bạn cần <a href="login.html">đăng nhập</a> với quyền ${getUserRole() === 'ADMIN' ? 'Admin' : 'Seller'} để thực hiện chức năng này. <a href="products.html">Quay lại</a>.</p>`;
        }
    }
    else if (page === 'cart.html') {
        const cartGrid = document.getElementById('cart-grid');
        if (cartGrid) {
            cartGrid.addEventListener('change', async e => {
                if (e.target.classList.contains('cart-item-quantity-input-api')) {
                    await updateCartItemQuantityAPI(e.target.dataset.productId, e.target.value);
                }
            });
            cartGrid.addEventListener('click', async e => {
                if (e.target.classList.contains('btn-remove-from-cart-api')) {
                    await removeCartItemAPI(e.target.dataset.productId);
                }
            });
        }
        const cartSummaryEl = document.getElementById('cart-summary');
        if (cartSummaryEl) {
            cartSummaryEl.addEventListener('click', async (e) => {
                if (e.target.classList.contains('btn-checkout')) {
                    const currentCart = await fetchCartData();
                    if (!currentCart || !currentCart.items || currentCart.items.length === 0) {
                        alert("Giỏ hàng của bạn đang trống. Vui lòng thêm sản phẩm.");
                        return;
                    }
                    window.location.href = 'checkout.html';
                }
            });
        }
        const btnClearCart = document.getElementById('btn-clear-cart');
        if (btnClearCart) {
            btnClearCart.addEventListener('click', () => handleClearCart(true));
        }
    }
    else if (page === 'checkout.html') {
        if (!isLoggedIn()) {
            alert("Bạn cần đăng nhập để tiến hành thanh toán.");
            window.location.href = 'login.html';
            return; 
        }

        const checkoutForm = document.getElementById('checkoutForm');
        const sameAsShippingCheckbox = document.getElementById('sameAsShipping');
        const billingAddressFieldset = document.getElementById('billingAddressFieldset');
        const checkoutErrorMessage = document.getElementById('checkout-error-message');
        const checkoutCartSummaryEl = document.getElementById('checkout-cart-summary');

        async function displayCheckoutSummary() {
            if (!checkoutCartSummaryEl) return;
            const cartData = await fetchCartData();
            if (cartData && cartData.items && cartData.items.length > 0) {
                let summaryHtml = '<h4>Tóm Tắt Đơn Hàng</h4><ul>';
                cartData.items.forEach(item => {
                    summaryHtml += `
                        <li>
                            ${item.productName || 'Sản phẩm'} x ${item.quantity}
                            <span>${(parseFloat(item.lineItemTotal) || 0).toLocaleString('vi-VN', { style: 'currency', currency: 'VND' })}</span>
                        </li>`;
                });
                summaryHtml += `</ul><p><strong>Tổng cộng: ${(parseFloat(cartData.grandTotal) || 0).toLocaleString('vi-VN', { style: 'currency', currency: 'VND' })}</strong></p>`;
                checkoutCartSummaryEl.innerHTML = summaryHtml;
            } else {
                checkoutCartSummaryEl.innerHTML = '<p>Giỏ hàng của bạn đang trống. <a href="products.html">Tiếp tục mua sắm</a>.</p>';
                const submitButton = checkoutForm?.querySelector('button[type="submit"]'); 
                if (submitButton) submitButton.disabled = true;
            }
        }

        async function handleCheckoutSubmit(event) {
            event.preventDefault();
            const form = event.target;
            const submitButton = form.querySelector('button[type="submit"]');

            if (submitButton) submitButton.disabled = true;
            if (checkoutErrorMessage) checkoutErrorMessage.style.display = 'none';

            const shippingData = {
                addressLine1: form.shippingAddressLine1.value,
                addressLine2: form.shippingAddressLine2.value,
                city: form.shippingCity.value,
                postalCode: form.shippingPostalCode.value,
                country: form.shippingCountry.value
            };

            let billingData;
            if (sameAsShippingCheckbox.checked) {
                billingData = { ...shippingData };
            } else {
                billingData = {
                    addressLine1: form.billingAddressLine1.value,
                    addressLine2: form.billingAddressLine2.value,
                    city: form.billingCity.value,
                    postalCode: form.billingPostalCode.value,
                    country: form.billingCountry.value
                };
                if (!billingData.addressLine1 || !billingData.city || !billingData.postalCode || !billingData.country) {
                   if(checkoutErrorMessage) {
                       checkoutErrorMessage.textContent = 'Vui lòng điền đầy đủ địa chỉ thanh toán.';
                       checkoutErrorMessage.style.display = 'block';
                   }
                   if(submitButton) submitButton.disabled = false;
                   return;
                }
            }

            const paymentData = form.paymentMethod.value;
            await handleCreateOrderWithDetails(shippingData, billingData, paymentData);
        }

        if (sameAsShippingCheckbox && billingAddressFieldset) {
            sameAsShippingCheckbox.addEventListener('change', () => {
                billingAddressFieldset.style.display = sameAsShippingCheckbox.checked ? 'none' : 'block';
                const billingInputs = billingAddressFieldset.querySelectorAll('input');
                billingInputs.forEach(input => {
                    input.required = !sameAsShippingCheckbox.checked;
                });
            });
            sameAsShippingCheckbox.dispatchEvent(new Event('change'));
        }

        if (checkoutForm) {
            checkoutForm.addEventListener('submit', handleCheckoutSubmit);
        }
        await displayCheckoutSummary(); 
    }
    else if (page === 'my-orders.html') {
        await loadMyOrders();
    }
    else if (page === 'order-detail.html') {
        const orderId = new URLSearchParams(window.location.search).get('id');
        if (orderId) {
            await loadOrderDetail(orderId);
        } else {
            const contentEl = document.getElementById('order-detail-content');
            if (contentEl) contentEl.innerHTML = '<p class="error-message">Không tìm thấy ID đơn hàng trong URL.</p>';
        }
    }
    else if (page === 'admin-send-notification.html') {
        if (!isLoggedIn() || getUserRole() !== 'ADMIN') {
            const formContainer = document.querySelector('section.form-container');
            if (formContainer) formContainer.innerHTML = `<h2>Gửi Thông Báo</h2><p class="error-message">Bạn cần đăng nhập với quyền Admin để vào trang này.</p>`;
        }
    }


    // --- Listener cho link giỏ hàng (luôn chạy) ---
    const navCartLink = document.getElementById('nav-cart-link');
    if (navCartLink) {
        navCartLink.addEventListener('click', async function(event) {
            event.preventDefault();
            if (!isLoggedIn()) {
                if (confirm("Bạn cần đăng nhập để xem giỏ hàng. Bạn có muốn chuyển đến trang đăng nhập không?")) { window.location.href = 'login.html'; } return;
            }
            const initSuccess = await initializeCart();
            if (initSuccess) { window.location.href = this.href; }
            else { alert("Đã có lỗi xảy ra khi chuẩn bị giỏ hàng của bạn. Vui lòng thử lại."); }
        });
    }

    // --- Listener cho thông báo (luôn chạy) ---
    const notificationBellLink = document.getElementById('notification-bell-link');
    const notificationDropdown = document.getElementById('notification-dropdown');
    const navNotificationBell = document.getElementById('nav-notification-bell');
    if (notificationBellLink && notificationDropdown && navNotificationBell) {
        notificationBellLink.addEventListener('click', (e) => {
            e.preventDefault(); e.stopPropagation();
            notificationDropdown.classList.toggle('show');
        });
        document.addEventListener('click', (e) => {
            if (notificationDropdown.classList.contains('show') && !navNotificationBell.contains(e.target)) {
                notificationDropdown.classList.remove('show');
            }
        });
        notificationDropdown.addEventListener('click', async (e) => {
            if (e.target.classList.contains('mark-as-read-btn')) {
                e.preventDefault(); e.stopPropagation();
                const notificationId = e.target.dataset.id;
                if (notificationId) { await markNotificationAsRead(notificationId); }
            } else if (e.target.closest('a.dropdown-item-notif.unread')) {
                e.stopPropagation();
                const notificationItem = e.target.closest('a.dropdown-item-notif');
                const notificationId = notificationItem.dataset.id;
                if (notificationId) { await markNotificationAsRead(notificationId); }
            }
        });
    }

    // --- GLOBAL EVENT LISTENERS (luôn chạy) ---
    document.body.addEventListener('click', async function(event) {
        const target = event.target;
        
        if (target.classList.contains('btn-add-to-cart')) {
            if (target.disabled) return;
            const { productId } = target.dataset;
            if (productId) await addToCartAPI(String(productId), 1, true);
            else console.error("Thêm vào giỏ: Thiếu data-product-id.");
        }
        else if (target.classList.contains('btn-buy-now')) {
            if (target.disabled) return;
            const { productId } = target.dataset;
            if (productId) {
                const success = await addToCartAPI(String(productId), 1, false);
                if (success) window.location.href = 'cart.html';
            } else console.error("Mua ngay: Thiếu data-product-id.");
        }
        else if (target.classList.contains('btn-deactivate-product')) {
            await handleDeactivateProduct(target); 
        }
        else if (target.classList.contains('btn-activate-product')) {
            await handleActivateProduct(target); 
        }
        else if (target.classList.contains('btn-seller-delete-product')) {

            await handleSellerDeleteProduct(target); 
        }
        else if (target.classList.contains('btn-seller-delete-product')) {
            const { productId } = target.dataset;
            if (productId) await handleSellerDeleteProduct(productId);
        }
        else if (target.classList.contains('btn-deactivate-product')) {
            const { productId } = target.dataset;
            if (productId) await handleDeactivateProduct(productId);
        }
        else if (target.classList.contains('btn-activate-product')) {
            const { productId } = target.dataset;
            if (productId) await handleActivateProduct(productId);
        }
        else if (target.classList.contains('btn-hard-delete-product')) { // Dành cho Admin
            const { productId } = target.dataset;
            if (productId) await handleHardDeleteProduct(productId);
        }
        else if (target.classList.contains('btn-view-seller')) {
            const sellerUserId = target.dataset.sellerId; 
            if (sellerUserId) {
                await openSellerModal(sellerUserId); 
            } else {
                console.error("View Store: Thiếu data-seller-id (phải là User ID).");
                alert("Không thể lấy thông tin cửa hàng (thiếu ID).");
            }
        }
        // Nút đóng (X) chung cho các modal
        else if (target.matches('.close-button')) { // Sử dụng class chung 'close-button'
            const modalToClose = target.closest('.modal'); // Tìm modal cha gần nhất
            if (modalToClose) {
                if (modalToClose.id === 'sellerInfoModal') closeSellerModal();
                else if (modalToClose.id === 'sellerRequestModal') modalToClose.style.display = 'none';
                // Thêm các modal khác nếu cần
                // else modalToClose.style.display = 'none'; // Hành vi mặc định
            }
        }
        // Listener cho admin duyệt/từ chối seller requests
        else if (target.classList.contains('btn-approve-request')) {
            const userId = target.dataset.userId;
            if (userId) await handleApproveRequest(userId);
        }
        else if (target.classList.contains('btn-reject-request')) {
            const userId = target.dataset.userId;
            console.warn("Chức năng Từ chối yêu cầu chưa được triển khai (handleRejectRequest). User ID:", userId);
            alert("Chức năng từ chối chưa được cài đặt.");
        }
    });
    window.addEventListener('click', (event) => {
        const sellerInfoModal = document.getElementById('sellerInfoModal');
        if (sellerInfoModal && event.target == sellerInfoModal) {
            closeSellerModal();
        }

        const sellerRequestModal = document.getElementById('sellerRequestModal');
        if (sellerRequestModal && event.target == sellerRequestModal) {
            sellerRequestModal.style.display = 'none';
        }
    });
});