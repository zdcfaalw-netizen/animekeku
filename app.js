// ==========================================
// NANIMEX - Firebase Config
// ==========================================

const firebaseConfig = {
  apiKey: "AIzaSyDo-cJq6NHP41O7heFIJbqez4cxJdW_YJE",
  authDomain: "tananimeid.firebaseapp.com",
  projectId: "tananimeid",
  storageBucket: "tananimeid.firebasestorage.app",
  messagingSenderId: "853243356833",
  appId: "1:853243356833:web:73d8fdee24023665a932e0",
  measurementId: "G-4LLH3MEZHB"
};

// ==========================================
// STATE MANAGEMENT
// ==========================================

const state = {
    currentUser: null,
    userData: null,
    isOwner: false,
    currentView: 'home',
    animeList: [],
    usersList: []
};

// Owner emails (ganti dengan email lu)
const OWNER_EMAILS = ['owner@nanimex.com', 'admin@nanimex.com'];

// ==========================================
// INITIALIZATION
// ==========================================

let app, auth, db, storage;

document.addEventListener('DOMContentLoaded', () => {
    console.log("NanimeX initializing...");
    
    // Initialize Firebase
    try {
        app = firebase.initializeApp(firebaseConfig);
        auth = firebase.auth();
        db = firebase.firestore();
        storage = firebase.storage();
        console.log("Firebase initialized");
        
        initApp();
    } catch (error) {
        console.error("Firebase init error:", error);
        showToast("Error initializing app");
    }
});

function initApp() {
    showSplash();
    
    // Auth state listener
    auth.onAuthStateChanged(async (user) => {
        if (user) {
            console.log("User logged in:", user.email);
            await handleUserLogin(user);
        } else {
            showAuthScreen();
            hideSplash();
        }
    });
    
    // Event listeners
    setupEventListeners();
}

// ==========================================
// AUTHENTICATION
// ==========================================

function setupEventListeners() {
    // Google Login
    const googleBtn = document.getElementById('google-login-btn');
    googleBtn?.addEventListener('click', async () => {
        showLoading(true);
        try {
            const provider = new firebase.auth.GoogleAuthProvider();
            provider.addScope('email');
            provider.addScope('profile');
            
            const result = await auth.signInWithPopup(provider);
            await handleUserLogin(result.user);
        } catch (error) {
            console.error("Google login error:", error);
            showAuthError(getAuthErrorMessage(error));
        } finally {
            showLoading(false);
        }
    });

    // Email Login
    const emailLoginBtn = document.getElementById('email-login-btn');
    emailLoginBtn?.addEventListener('click', async () => {
        const email = document.getElementById('email-input').value.trim();
        const password = document.getElementById('password-input').value;
        
        if (!email || !password) {
            showAuthError("Email dan password wajib diisi");
            return;
        }
        
        showLoading(true);
        try {
            const result = await auth.signInWithEmailAndPassword(email, password);
            await handleUserLogin(result.user);
        } catch (error) {
            showAuthError(getAuthErrorMessage(error));
        } finally {
            showLoading(false);
        }
    });

    // Register
    const registerBtn = document.getElementById('register-btn');
    registerBtn?.addEventListener('click', async () => {
        const email = document.getElementById('email-input').value.trim();
        const password = document.getElementById('password-input').value;
        
        if (!email || !password) {
            showAuthError("Email dan password wajib diisi");
            return;
        }
        
        if (password.length < 6) {
            showAuthError("Password minimal 6 karakter");
            return;
        }
        
        showLoading(true);
        try {
            const result = await auth.createUserWithEmailAndPassword(email, password);
            await createUserDocument(result.user);
            await handleUserLogin(result.user);
        } catch (error) {
            showAuthError(getAuthErrorMessage(error));
        } finally {
            showLoading(false);
        }
    });

    // Logout
    const logoutBtn = document.getElementById('logout-btn');
    logoutBtn?.addEventListener('click', async () => {
        showLoading(true);
        try {
            await auth.signOut();
            state.currentUser = null;
            state.userData = null;
            showAuthScreen();
            showToast("Berhasil keluar");
        } catch (error) {
            showToast("Error: " + error.message);
        } finally {
            showLoading(false);
        }
    });

    // Navigation
    document.querySelectorAll('.tab-item').forEach(tab => {
        tab.addEventListener('click', () => {
            const view = tab.dataset.view;
            switchView(view);
            document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
        });
    });

    // Search
    const searchInput = document.getElementById('search-input');
    searchInput?.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        const results = state.animeList.filter(a => a.title.toLowerCase().includes(query));
        const container = document.getElementById('search-results');
        if (container) {
            container.innerHTML = '';
            results.forEach(anime => container.appendChild(createAnimeCard(anime)));
        }
    });
}

async function handleUserLogin(user) {
    try {
        const userDoc = await db.collection('users').doc(user.uid).get();
        
        if (!userDoc.exists) {
            await createUserDocument(user);
        }
        
        state.currentUser = user;
        state.userData = userDoc.data() || {};
        
        state.isOwner = OWNER_EMAILS.includes(user.email) || state.userData.role === 'owner';
        
        updateProfileUI();
        showMainApp();
        loadAnimeData();
        
        if (state.isOwner) {
            showOwnerTab();
            loadOwnerStats();
        }
        
        hideSplash();
        showToast("Selamat datang, " + (user.displayName || user.email));
        
    } catch (error) {
        console.error("Handle login error:", error);
        showAuthError("Error loading user data");
        hideSplash();
    }
}

async function createUserDocument(user) {
    const userData = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || user.email.split('@')[0],
        photoURL: user.photoURL || null,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        level: 1,
        xp: 0,
        balance: 0,
        role: 'user',
        watchHistory: [],
        favorites: []
    };
    
    await db.collection('users').doc(user.uid).set(userData);
    state.userData = userData;
}

// ==========================================
// UI FUNCTIONS
// ==========================================

function showSplash() {
    const splash = document.getElementById('splash-screen');
    if (splash) {
        splash.style.visibility = 'visible';
        splash.style.opacity = '1';
    }
}

function hideSplash() {
    setTimeout(() => {
        const splash = document.getElementById('splash-screen');
        if (splash) {
            splash.style.opacity = '0';
            splash.style.visibility = 'hidden';
        }
    }, 2000);
}

function showAuthScreen() {
    const authScreen = document.getElementById('auth-screen');
    const mainApp = document.getElementById('main-app');
    if (authScreen) authScreen.classList.remove('hidden');
    if (mainApp) mainApp.classList.add('hidden');
}

function showMainApp() {
    const authScreen = document.getElementById('auth-screen');
    const mainApp = document.getElementById('main-app');
    if (authScreen) authScreen.classList.add('hidden');
    if (mainApp) mainApp.classList.remove('hidden');
}

function showAuthError(message) {
    const errorEl = document.getElementById('auth-error');
    if (errorEl) {
        errorEl.textContent = message;
        setTimeout(() => errorEl.textContent = '', 5000);
    }
}

function showToast(message) {
    const toast = document.getElementById('toast');
    if (toast) {
        toast.textContent = message;
        toast.classList.remove('hidden');
        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.classList.add('hidden'), 300);
        }, 3000);
    }
}

function showLoading(show) {
    const loading = document.getElementById('loading-overlay');
    if (loading) {
        if (show) loading.classList.remove('hidden');
        else loading.classList.add('hidden');
    }
}

function switchView(viewName) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const targetView = document.getElementById(viewName + '-view');
    if (targetView) targetView.classList.add('active');
    state.currentView = viewName;
}

function updateProfileUI() {
    if (!state.currentUser) return;
    
    const headerAvatar = document.getElementById('header-avatar');
    const profileAvatar = document.getElementById('profile-avatar');
    const profileName = document.getElementById('profile-name');
    const profileEmail = document.getElementById('profile-email');
    const userLevel = document.getElementById('user-level');
    const xpFill = document.getElementById('xp-fill');
    const userBalance = document.getElementById('user-balance');
    
    if (headerAvatar && state.currentUser.photoURL) {
        headerAvatar.style.backgroundImage = `url(${state.currentUser.photoURL})`;
    }
    
    if (profileAvatar && state.currentUser.photoURL) {
        profileAvatar.style.backgroundImage = `url(${state.currentUser.photoURL})`;
    }
    
    if (profileName) profileName.textContent = state.currentUser.displayName || state.userData?.displayName || 'User';
    if (profileEmail) profileEmail.textContent = state.currentUser.email;
    
    if (state.userData) {
        if (userLevel) userLevel.textContent = `Lv. ${state.userData.level || 1}`;
        if (xpFill) xpFill.style.width = `${(state.userData.xp % 100)}%`;
        if (userBalance) userBalance.textContent = `Rp ${(state.userData.balance || 0).toLocaleString()}`;
    }
}

function showOwnerTab() {
    const ownerTab = document.querySelector('.owner-tab');
    if (ownerTab) ownerTab.classList.remove('hidden');
}

// ==========================================
// DATA LOADING
// ==========================================

async function loadAnimeData() {
    try {
        const snapshot = await db.collection('anime').orderBy('createdAt', 'desc').limit(10).get();
        state.animeList = [];
        
        const latestContainer = document.getElementById('latest-anime');
        const popularContainer = document.getElementById('popular-anime');
        
        if (latestContainer) latestContainer.innerHTML = '';
        if (popularContainer) popularContainer.innerHTML = '';
        
        snapshot.forEach(doc => {
            const anime = { id: doc.id, ...doc.data() };
            state.animeList.push(anime);
            
            const card = createAnimeCard(anime);
            if (latestContainer) latestContainer.appendChild(card.cloneNode(true));
            if (popularContainer && anime.rating > 8) popularContainer.appendChild(card);
        });
        
    } catch (error) {
        console.error("Error loading anime:", error);
        loadDummyAnime();
    }
}

function createAnimeCard(anime) {
    const div = document.createElement('div');
    div.className = 'anime-card';
    div.innerHTML = `
        <div class="anime-poster" style="background-image: url(${anime.poster || 'https://via.placeholder.com/300x400'});">
            ${anime.episode ? `<span class="anime-badge">EP ${anime.episode}</span>` : ''}
        </div>
        <div class="anime-info">
            <div class="anime-title">${anime.title}</div>
            <div class="anime-meta">${anime.genre || 'Anime'} • ${anime.rating || 'N/A'}⭐</div>
        </div>
    `;
    div.addEventListener('click', () => showToast(`Membuka ${anime.title}...`));
    return div;
}

function loadDummyAnime() {
    const dummyAnime = [
        { title: 'Attack on Titan', genre: 'Action', rating: 9.2, episode: 'S4 E28', poster: 'https://cdn.myanimelist.net/images/anime/10/47347.jpg' },
        { title: 'Demon Slayer', genre: 'Action', rating: 8.7, episode: 'S3 E11', poster: 'https://cdn.myanimelist.net/images/anime/1286/99889.jpg' },
        { title: 'Jujutsu Kaisen', genre: 'Supernatural', rating: 8.8, episode: 'S2 E23', poster: 'https://cdn.myanimelist.net/images/anime/1171/109222.jpg' },
        { title: 'One Piece', genre: 'Adventure', rating: 9.0, episode: 'E1071', poster: 'https://cdn.myanimelist.net/images/anime/6/73245.jpg' }
    ];
    
    const latestContainer = document.getElementById('latest-anime');
    const popularContainer = document.getElementById('popular-anime');
    
    dummyAnime.forEach(anime => {
        const card = createAnimeCard(anime);
        if (latestContainer) latestContainer.appendChild(card.cloneNode(true));
        if (popularContainer) popularContainer.appendChild(card.cloneNode(true));
    });
}

async function loadOwnerStats() {
    if (!state.isOwner) return;
    
    try {
        const usersSnapshot = await db.collection('users').get();
        const animeSnapshot = await db.collection('anime').get();
        
        const totalUsers = document.getElementById('total-users');
        const totalAnime = document.getElementById('total-anime');
        
        if (totalUsers) totalUsers.textContent = usersSnapshot.size;
        if (totalAnime) totalAnime.textContent = animeSnapshot.size;
        
    } catch (error) {
        console.error("Error loading stats:", error);
    }
}

// ==========================================
// UTILITY
// ==========================================

function getAuthErrorMessage(error) {
    const codes = {
        'auth/popup-closed-by-user': 'Login dibatalkan',
        'auth/cancelled-popup-request': 'Login dibatalkan',
        'auth/popup-blocked': 'Popup diblokir browser',
        'auth/account-exists-with-different-credential': 'Email sudah terdaftar dengan metode lain',
        'auth/invalid-email': 'Email tidak valid',
        'auth/user-disabled': 'Akun dinonaktifkan',
        'auth/user-not-found': 'User tidak ditemukan',
        'auth/wrong-password': 'Password salah',
        'auth/email-already-in-use': 'Email sudah terdaftar',
        'auth/weak-password': 'Password terlalu lemah',
        'auth/network-request-failed': 'Koneksi internet bermasalah',
        'auth/invalid-credential': 'Kredensial tidak valid',
        'auth/operation-not-allowed': 'Operasi tidak diizinkan'
    };
    return codes[error.code] || error.message || 'Terjadi kesalahan';
}
