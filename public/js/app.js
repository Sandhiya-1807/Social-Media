const API = '/api';

async function api(endpoint, options = {}) {
  const res = await fetch(`${API}${endpoint}`, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...options
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong');
  }

  return data;
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('out');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function setButtonLoading(btn, loading) {
  if (!btn) return;
  btn.disabled = loading;
  btn.classList.toggle('loading', loading);
}

function formatTime(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = (now - date) / 1000;

  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;

  return date.toLocaleDateString();
}

function getInitials(name) {
  return name ? name.charAt(0).toUpperCase() : '?';
}

function renderAvatar(user, size = '') {
  const cls = size ? `avatar ${size}` : 'avatar avatar-sm';
  if (user.avatar) {
    return `<div class="${cls}"><img src="${escapeHtml(user.avatar)}" alt="${escapeHtml(user.username)}"></div>`;
  }
  return `<div class="${cls}">${getInitials(user.username)}</div>`;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function skeletonPosts() {
  return `<div class="skeleton-list">
    <div class="skeleton-card"></div>
    <div class="skeleton-card"></div>
    <div class="skeleton-card"></div>
  </div>`;
}

let currentUser = null;

async function checkAuth() {
  try {
    const data = await api('/auth/me');
    currentUser = data.user;
    return true;
  } catch {
    currentUser = null;
    return false;
  }
}

function updateNavState(page) {
  document.querySelectorAll('.nav-icon-btn').forEach(b => b.classList.remove('active'));
  if (page === 'feed') document.getElementById('nav-feed')?.classList.add('active');
  if (page === 'discover') document.getElementById('nav-discover')?.classList.add('active');
  if (page === 'profile') document.getElementById('nav-profile')?.classList.add('active');
}

function updateCreatePostAvatar() {
  const el = document.getElementById('create-post-avatar');
  if (el && currentUser) {
    el.innerHTML = currentUser.avatar
      ? `<div class="avatar avatar-sm"><img src="${escapeHtml(currentUser.avatar)}" alt=""></div>`
      : `<div class="avatar avatar-sm">${getInitials(currentUser.username)}</div>`;
  }
}

function showView(viewId) {
  document.querySelectorAll('.view').forEach(v => {
    if (!v.classList.contains('hidden')) {
      v.classList.remove('view-enter');
    }
  });

  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  const view = document.getElementById(viewId);
  if (view) {
    view.classList.remove('hidden');
    view.classList.add('view-enter');
  }

  const navbar = document.getElementById('navbar');
  if (viewId === 'login-view' || viewId === 'register-view') {
    navbar.classList.add('hidden');
  } else {
    navbar.classList.remove('hidden');
    if (currentUser) {
      document.getElementById('nav-username').textContent = `@${currentUser.username}`;
      updateCreatePostAvatar();
    }
  }
}

function navigateTo(page, param) {
  if (page === 'feed') {
    showView('feed-view');
    updateNavState('feed');
    loadFeed(document.querySelector('.tab-btn.active')?.dataset.tab || 'all');
  } else if (page === 'discover') {
    showView('discover-view');
    updateNavState('discover');
    loadDiscover();
  } else if (page === 'profile') {
    showView('profile-view');
    updateNavState('profile');
    loadProfile(param || currentUser.id);
  } else if (page === 'login') {
    showView('login-view');
  } else if (page === 'register') {
    showView('register-view');
  }
}

async function init() {
  const hash = window.location.hash.slice(1);
  const isAuth = await checkAuth();

  if (isAuth) {
    if (hash.startsWith('profile/')) {
      navigateTo('profile', hash.split('/')[1]);
    } else if (hash === 'discover') {
      navigateTo('discover');
    } else {
      navigateTo('feed');
    }
  } else {
    navigateTo(hash === 'register' ? 'register' : 'login');
  }

  setupEventListeners();
  setupModalListeners();
}

function setupEventListeners() {
  document.getElementById('logo').addEventListener('click', () => {
    window.location.hash = '';
    navigateTo('feed');
  });

  document.getElementById('nav-feed').addEventListener('click', () => {
    window.location.hash = '';
    navigateTo('feed');
  });

  document.getElementById('nav-discover').addEventListener('click', () => {
    window.location.hash = 'discover';
    navigateTo('discover');
  });

  document.getElementById('nav-profile').addEventListener('click', () => {
    window.location.hash = `profile/${currentUser.id}`;
    navigateTo('profile', currentUser.id);
  });

  document.getElementById('profile-back').addEventListener('click', () => {
    window.location.hash = '';
    navigateTo('feed');
  });

  document.getElementById('nav-logout').addEventListener('click', async () => {
    await api('/auth/logout', { method: 'POST' });
    currentUser = null;
    showToast('Logged out successfully', 'info');
    navigateTo('login');
  });

  document.getElementById('login-form').addEventListener('submit', handleLogin);
  document.getElementById('register-form').addEventListener('submit', handleRegister);
  document.getElementById('show-register').addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo('register');
  });
  document.getElementById('show-login').addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo('login');
  });

  document.getElementById('create-post-form').addEventListener('submit', handleCreatePost);

  const postContent = document.getElementById('post-content');
  const charCount = document.getElementById('char-count');
  postContent.addEventListener('input', () => {
    const len = postContent.value.length;
    charCount.textContent = `${len} / 500`;
    charCount.classList.toggle('warn', len > 400);
    charCount.classList.toggle('limit', len >= 500);
  });

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadFeed(btn.dataset.tab);
    });
  });
}

async function handleLogin(e) {
  e.preventDefault();
  const errorEl = document.getElementById('login-error');
  const btn = e.target.querySelector('button[type="submit"]');
  errorEl.classList.add('hidden');

  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;

  setButtonLoading(btn, true);
  try {
    const data = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    currentUser = data.user;
    showToast(`Welcome back, @${currentUser.username}!`, 'success');
    navigateTo('feed');
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.classList.remove('hidden');
  } finally {
    setButtonLoading(btn, false);
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const errorEl = document.getElementById('register-error');
  const btn = e.target.querySelector('button[type="submit"]');
  errorEl.classList.add('hidden');

  const username = document.getElementById('register-username').value.trim();
  const email = document.getElementById('register-email').value.trim();
  const password = document.getElementById('register-password').value;

  setButtonLoading(btn, true);
  try {
    const data = await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password })
    });
    currentUser = data.user;
    showToast('Account created! Welcome to ConnectHub 🎉', 'success');
    navigateTo('feed');
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.classList.remove('hidden');
  } finally {
    setButtonLoading(btn, false);
  }
}

async function handleCreatePost(e) {
  e.preventDefault();
  const textarea = document.getElementById('post-content');
  const btn = e.target.querySelector('button[type="submit"]');
  const content = textarea.value.trim();
  if (!content) return;

  setButtonLoading(btn, true);
  try {
    await api('/posts', {
      method: 'POST',
      body: JSON.stringify({ content })
    });
    textarea.value = '';
    document.getElementById('char-count').textContent = '0 / 500';
    document.getElementById('char-count').classList.remove('warn', 'limit');
    showToast('Post published!', 'success');
    const activeTab = document.querySelector('.tab-btn.active').dataset.tab;
    loadFeed(activeTab);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setButtonLoading(btn, false);
  }
}

async function loadFeed(tab) {
  const container = document.getElementById('posts-container');
  container.innerHTML = skeletonPosts();

  try {
    const endpoint = tab === 'following' ? '/posts/feed' : '/posts';
    const data = await api(endpoint);
    renderPosts(data.posts, container, tab);
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><h3>Something went wrong</h3><p>${escapeHtml(err.message)}</p></div>`;
  }
}

function renderPosts(posts, container, tab) {
  const activeTab = tab || document.querySelector('.tab-btn.active')?.dataset.tab || 'all';

  if (!posts.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${activeTab === 'following' ? '👥' : '📝'}</div>
        <h3>No posts yet</h3>
        <p>${activeTab === 'following'
          ? 'Follow some users to see their posts in your feed!'
          : 'Be the first to share something with the world!'}</p>
      </div>`;
    return;
  }

  container.innerHTML = posts.map((post, i) => renderPostCard(post, i)).join('');
  attachPostListeners(container);
}

function renderPostCard(post, index = 0) {
  const delay = Math.min(index * 0.07, 0.5);
  return `
    <article class="post-card" data-post-id="${post.id}" style="animation-delay: ${delay}s">
      <div class="post-header">
        ${renderAvatar(post)}
        <div class="post-author">
          <div class="post-author-name" data-user-id="${post.user_id}">@${escapeHtml(post.username)}</div>
          <div class="post-time">${formatTime(post.created_at)}</div>
        </div>
        ${post.user_id === currentUser.id ? `<button class="btn btn-danger btn-sm delete-post-btn" data-post-id="${post.id}">Delete</button>` : ''}
      </div>
      <div class="post-content post-card-clickable" data-open-post="${post.id}">${escapeHtml(post.content)}</div>
      <div class="post-actions">
        <button class="action-btn like-btn ${post.liked ? 'liked' : ''}" data-post-id="${post.id}">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="${post.liked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
          </svg>
          <span class="like-count">${post.likeCount}</span>
        </button>
        <button class="action-btn comment-toggle-btn" data-post-id="${post.id}">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
          <span class="comment-count">${post.commentCount}</span>
        </button>
      </div>
      ${post.commentCount > 0 ? `<div class="post-view-comments post-card-clickable" data-open-post="${post.id}">View ${post.commentCount === 1 ? 'the' : 'all ' + post.commentCount} comment${post.commentCount === 1 ? '' : 's'}</div>` : ''}
      <div class="comments-section hidden" id="comments-${post.id}">
        <form class="comment-form" data-post-id="${post.id}">
          <input type="text" placeholder="Write a comment..." required maxlength="300">
          <button type="submit" class="btn btn-primary btn-sm">Reply</button>
        </form>
        <div class="comments-list"></div>
      </div>
    </article>`;
}

function attachPostListeners(container) {
  container.querySelectorAll('[data-open-post]').forEach(el => {
    el.addEventListener('click', () => openPostModal(el.dataset.openPost));
  });

  container.querySelectorAll('.post-author-name').forEach(el => {
    el.addEventListener('click', () => {
      const userId = el.dataset.userId;
      window.location.hash = `profile/${userId}`;
      navigateTo('profile', userId);
    });
  });

  container.querySelectorAll('.like-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const postId = btn.dataset.postId;
      try {
        const data = await api(`/posts/${postId}/like`, { method: 'POST' });
        btn.classList.toggle('liked', data.liked);
        const countEl = btn.querySelector('.like-count');
        countEl.textContent = data.likeCount;
        countEl.classList.add('bump');
        setTimeout(() => countEl.classList.remove('bump'), 300);
        const svg = btn.querySelector('svg');
        svg.setAttribute('fill', data.liked ? 'currentColor' : 'none');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  container.querySelectorAll('.comment-toggle-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const postId = btn.dataset.postId;
      const section = document.getElementById(`comments-${postId}`);
      const isOpen = !section.classList.contains('hidden');

      container.querySelectorAll('.comment-toggle-btn').forEach(b => b.classList.remove('active-comment'));
      container.querySelectorAll('.comments-section').forEach(s => s.classList.add('hidden'));

      if (!isOpen) {
        section.classList.remove('hidden');
        btn.classList.add('active-comment');
        await loadComments(postId);
        section.querySelector('input')?.focus();
      }
    });
  });

  container.querySelectorAll('.comment-form').forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const postId = form.dataset.postId;
      const input = form.querySelector('input');
      const submitBtn = form.querySelector('button[type="submit"]');
      const content = input.value.trim();
      if (!content) return;

      setButtonLoading(submitBtn, true);
      try {
        await api(`/posts/${postId}/comments`, {
          method: 'POST',
          body: JSON.stringify({ content })
        });
        input.value = '';
        await loadComments(postId);
        const countEl = container.querySelector(`.comment-toggle-btn[data-post-id="${postId}"] .comment-count`);
        if (countEl) {
          countEl.textContent = parseInt(countEl.textContent) + 1;
          countEl.classList.add('bump');
          setTimeout(() => countEl.classList.remove('bump'), 300);
        }
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setButtonLoading(submitBtn, false);
      }
    });
  });

  container.querySelectorAll('.delete-post-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Delete this post?')) return;
      const card = btn.closest('.post-card');
      try {
        await api(`/posts/${btn.dataset.postId}`, { method: 'DELETE' });
        card.classList.add('removing');
        setTimeout(() => card.remove(), 300);
        showToast('Post deleted', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

async function loadComments(postId) {
  const section = document.getElementById(`comments-${postId}`);
  const list = section.querySelector('.comments-list');
  list.innerHTML = '<div class="loading">Loading comments...</div>';

  try {
    const data = await api(`/posts/${postId}/comments`);
    if (!data.comments.length) {
      list.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;padding:8px 0;">No comments yet — start the conversation!</p>';
      return;
    }
    list.innerHTML = data.comments.map((c, i) => `
      <div class="comment" style="animation-delay: ${i * 0.05}s">
        ${renderAvatar(c)}
        <div class="comment-body">
          <div class="comment-author" data-user-id="${c.user_id}">@${escapeHtml(c.username)}</div>
          <div class="comment-text">${escapeHtml(c.content)}</div>
          <div class="comment-time">${formatTime(c.created_at)}</div>
        </div>
      </div>`).join('');

    list.querySelectorAll('.comment-author').forEach(el => {
      el.addEventListener('click', () => {
        window.location.hash = `profile/${el.dataset.userId}`;
        navigateTo('profile', el.dataset.userId);
      });
    });
  } catch (err) {
    list.innerHTML = `<p style="color:var(--danger);">${escapeHtml(err.message)}</p>`;
  }
}

async function loadProfile(userId) {
  const container = document.getElementById('profile-container');
  container.innerHTML = '<div class="skeleton-profile"></div>';

  try {
    const data = await api(`/users/${userId}`);
    const user = data.user;
    const isOwn = currentUser.id === user.id;

    container.innerHTML = `
      <div class="profile-header">
        <div class="profile-cover"></div>
        <div class="profile-body">
          ${user.avatar
            ? `<div class="avatar"><img src="${escapeHtml(user.avatar)}" alt="${escapeHtml(user.username)}"></div>`
            : `<div class="avatar">${getInitials(user.username)}</div>`}
          <h2>@${escapeHtml(user.username)}</h2>
          <p class="profile-bio">${user.bio ? escapeHtml(user.bio) : 'No bio yet — tell the world about yourself!'}</p>
          <div class="profile-stats">
            <div class="stat"><div class="stat-value">${user.postCount}</div><div class="stat-label">Posts</div></div>
            <div class="stat"><div class="stat-value">${user.followerCount}</div><div class="stat-label">Followers</div></div>
            <div class="stat"><div class="stat-value">${user.followingCount}</div><div class="stat-label">Following</div></div>
          </div>
          <div class="profile-actions">
            ${isOwn
              ? '<button class="btn btn-secondary" id="edit-profile-btn">✏️ Edit Profile</button>'
              : `<button class="btn btn-follow ${user.isFollowing ? 'following' : ''}" id="follow-btn" data-user-id="${user.id}">
                  ${user.isFollowing ? '✓ Following' : '+ Follow'}
                </button>`}
          </div>
          ${isOwn ? `
            <form class="edit-profile-form hidden" id="edit-profile-form">
              <div class="form-group">
                <label>Bio</label>
                <textarea id="edit-bio" placeholder="Tell us about yourself...">${escapeHtml(user.bio || '')}</textarea>
              </div>
              <div class="form-group">
                <label>Avatar URL</label>
                <input type="url" id="edit-avatar" value="${escapeHtml(user.avatar || '')}" placeholder="https://example.com/photo.jpg">
              </div>
              <button type="submit" class="btn btn-primary btn-glow">
                <span class="btn-text">Save Changes</span>
                <span class="btn-loader hidden"></span>
              </button>
            </form>` : ''}
        </div>
      </div>
      <h3 class="profile-posts-title">Posts by @${escapeHtml(user.username)}</h3>
      <div id="profile-posts"></div>`;

    if (isOwn) {
      document.getElementById('edit-profile-btn').addEventListener('click', () => {
        document.getElementById('edit-profile-form').classList.toggle('hidden');
      });

      document.getElementById('edit-profile-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('button[type="submit"]');
        setButtonLoading(btn, true);
        try {
          const bio = document.getElementById('edit-bio').value;
          const avatar = document.getElementById('edit-avatar').value;
          await api('/users/profile', {
            method: 'PUT',
            body: JSON.stringify({ bio, avatar })
          });
          showToast('Profile updated!', 'success');
          loadProfile(userId);
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setButtonLoading(btn, false);
        }
      });
    } else {
      document.getElementById('follow-btn').addEventListener('click', async (e) => {
        const btn = e.target;
        try {
          const result = await api(`/users/${userId}/follow`, { method: 'POST' });
          btn.classList.toggle('following', result.following);
          btn.textContent = result.following ? '✓ Following' : '+ Follow';
          showToast(result.following ? `Now following @${user.username}` : `Unfollowed @${user.username}`, 'info');
          loadProfile(userId);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    const postsData = await api(`/posts/user/${userId}`);
    const postsContainer = document.getElementById('profile-posts');
    renderPosts(postsData.posts, postsContainer);
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">😕</div><h3>Profile not found</h3><p>${escapeHtml(err.message)}</p></div>`;
  }
}

function renderUserCards(users, container) {
  if (!users.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><h3>No users found</h3><p>Try a different search</p></div>`;
    return;
  }

  container.innerHTML = `<div class="user-card-list">${users.map(u => `
    <div class="user-card" data-user-id="${u.id}">
      <div class="user-card-info" data-user-id="${u.id}">
        ${renderAvatar(u, 'avatar-sm')}
        <div>
          <div class="user-card-name">@${escapeHtml(u.username)}</div>
          <div class="user-card-meta">${u.followerCount} follower${u.followerCount === 1 ? '' : 's'}</div>
        </div>
      </div>
      <button class="btn btn-follow btn-sm ${u.isFollowing ? 'following' : ''}" data-user-id="${u.id}">
        ${u.isFollowing ? '✓ Following' : '+ Follow'}
      </button>
    </div>`).join('')}</div>`;

  container.querySelectorAll('.user-card-info').forEach(el => {
    el.addEventListener('click', () => {
      const userId = el.dataset.userId;
      window.location.hash = `profile/${userId}`;
      navigateTo('profile', userId);
    });
  });

  container.querySelectorAll('.btn-follow').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const userId = btn.dataset.userId;
      try {
        const result = await api(`/users/${userId}/follow`, { method: 'POST' });
        btn.classList.toggle('following', result.following);
        btn.textContent = result.following ? '✓ Following' : '+ Follow';
        showToast(result.following ? 'Now following' : 'Unfollowed', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

let discoverSearchTimeout = null;

async function loadDiscover() {
  const suggestedContainer = document.getElementById('discover-suggested');
  const resultsContainer = document.getElementById('discover-search-results');
  resultsContainer.innerHTML = '';
  suggestedContainer.innerHTML = skeletonPosts();
  document.getElementById('suggested-title').classList.remove('hidden');

  try {
    const data = await api('/users/discover/suggested');
    renderUserCards(data.users, suggestedContainer);
  } catch (err) {
    suggestedContainer.innerHTML = `<p style="color:var(--danger);">${escapeHtml(err.message)}</p>`;
  }

  const searchInput = document.getElementById('discover-search-input');
  searchInput.value = '';
  searchInput.oninput = () => {
    clearTimeout(discoverSearchTimeout);
    const q = searchInput.value.trim();

    if (!q) {
      resultsContainer.innerHTML = '';
      document.getElementById('suggested-title').classList.remove('hidden');
      suggestedContainer.classList.remove('hidden');
      return;
    }

    document.getElementById('suggested-title').classList.add('hidden');
    suggestedContainer.classList.add('hidden');

    discoverSearchTimeout = setTimeout(async () => {
      resultsContainer.innerHTML = skeletonPosts();
      try {
        const data = await api(`/users/discover/search?q=${encodeURIComponent(q)}`);
        renderUserCards(data.users, resultsContainer);
      } catch (err) {
        resultsContainer.innerHTML = `<p style="color:var(--danger);">${escapeHtml(err.message)}</p>`;
      }
    }, 300);
  };
}

let currentModalPostId = null;

function syncPostCardInFeed(postId, { liked, likeCount, commentCount } = {}) {
  document.querySelectorAll(`.post-card[data-post-id="${postId}"]`).forEach(card => {
    if (liked !== undefined) {
      const likeBtn = card.querySelector('.like-btn');
      likeBtn.classList.toggle('liked', liked);
      likeBtn.querySelector('svg').setAttribute('fill', liked ? 'currentColor' : 'none');
    }
    if (likeCount !== undefined) {
      card.querySelector('.like-count').textContent = likeCount;
    }
    if (commentCount !== undefined) {
      const countEl = card.querySelector('.comment-count');
      if (countEl) countEl.textContent = commentCount;
    }
  });
}

async function openPostModal(postId) {
  currentModalPostId = postId;
  const overlay = document.getElementById('post-modal-overlay');
  const header = document.getElementById('modal-post-header');
  const body = document.getElementById('modal-post-body');
  const actions = document.getElementById('modal-post-actions');
  const commentsEl = document.getElementById('modal-post-comments');

  overlay.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  header.innerHTML = '';
  body.innerHTML = '<div class="loading">Loading post...</div>';
  actions.innerHTML = '';
  commentsEl.innerHTML = '';

  try {
    const data = await api(`/posts/${postId}`);
    const post = data.post;

    header.innerHTML = `
      ${renderAvatar(post)}
      <div class="post-author">
        <div class="post-author-name" data-user-id="${post.user_id}">@${escapeHtml(post.username)}</div>
        <div class="post-time">${formatTime(post.created_at)}</div>
      </div>`;
    header.querySelector('.post-author-name').addEventListener('click', () => {
      closePostModal();
      window.location.hash = `profile/${post.user_id}`;
      navigateTo('profile', post.user_id);
    });

    body.innerHTML = escapeHtml(post.content);

    actions.innerHTML = `
      <button class="action-btn like-btn ${post.liked ? 'liked' : ''}" id="modal-like-btn">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="${post.liked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
        </svg>
        <span class="like-count">${post.likeCount}</span>
      </button>
      <span class="action-btn" style="cursor:default;">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        <span class="comment-count">${post.commentCount}</span>
      </span>`;

    document.getElementById('modal-like-btn').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      try {
        const result = await api(`/posts/${postId}/like`, { method: 'POST' });
        btn.classList.toggle('liked', result.liked);
        btn.querySelector('svg').setAttribute('fill', result.liked ? 'currentColor' : 'none');
        btn.querySelector('.like-count').textContent = result.likeCount;
        syncPostCardInFeed(postId, { liked: result.liked, likeCount: result.likeCount });
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    await loadModalComments(postId);
  } catch (err) {
    body.innerHTML = `<p style="color:var(--danger);">${escapeHtml(err.message)}</p>`;
  }
}

async function loadModalComments(postId) {
  const commentsEl = document.getElementById('modal-post-comments');
  commentsEl.innerHTML = '<div class="loading">Loading comments...</div>';

  try {
    const data = await api(`/posts/${postId}/comments`);
    if (!data.comments.length) {
      commentsEl.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;">No comments yet — start the conversation!</p>';
      return;
    }
    commentsEl.innerHTML = data.comments.map(c => `
      <div class="comment">
        ${renderAvatar(c)}
        <div class="comment-body">
          <div class="comment-author" data-user-id="${c.user_id}">@${escapeHtml(c.username)}</div>
          <div class="comment-text">${escapeHtml(c.content)}</div>
          <div class="comment-time">${formatTime(c.created_at)}</div>
        </div>
      </div>`).join('');

    commentsEl.querySelectorAll('.comment-author').forEach(el => {
      el.addEventListener('click', () => {
        closePostModal();
        window.location.hash = `profile/${el.dataset.userId}`;
        navigateTo('profile', el.dataset.userId);
      });
    });
  } catch (err) {
    commentsEl.innerHTML = `<p style="color:var(--danger);">${escapeHtml(err.message)}</p>`;
  }
}

function closePostModal() {
  document.getElementById('post-modal-overlay').classList.add('hidden');
  document.body.style.overflow = '';
  currentModalPostId = null;
}

function setupModalListeners() {
  document.getElementById('post-modal-close').addEventListener('click', closePostModal);

  document.getElementById('post-modal-overlay').addEventListener('click', (e) => {
    if (e.target.id === 'post-modal-overlay') closePostModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && currentModalPostId) closePostModal();
  });

  document.getElementById('modal-comment-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('modal-comment-input');
    const content = input.value.trim();
    if (!content || !currentModalPostId) return;

    try {
      await api(`/posts/${currentModalPostId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content })
      });
      input.value = '';
      await loadModalComments(currentModalPostId);
      const commentCountEl = document.querySelector('#modal-post-actions .comment-count');
      const newCount = commentCountEl ? parseInt(commentCountEl.textContent) + 1 : undefined;
      if (commentCountEl) commentCountEl.textContent = newCount;
      syncPostCardInFeed(currentModalPostId, { commentCount: newCount });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

document.addEventListener('DOMContentLoaded', init);
