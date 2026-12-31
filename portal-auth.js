import {diagnosticRead} from './portal-auth-diagnostic.mjs';
import {watchLaborBoundary} from './labor-access-watch.mjs';
import {effectiveMember,lifecycleApplies} from './portal-lifecycle-model.mjs';
import {
  getAuth,
  GoogleAuthProvider,
  browserLocalPersistence,
  getRedirectResult,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import {
  getDatabase,
  get,
  onValue,
  ref,
  serverTimestamp,
  update,
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js';
import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import { watchPortalSession } from './portal-session-watch.mjs?v=auth-guide-20261231';
import { readServerProfile } from './portal-server-profile.mjs';

export const PORTAL_ROLES = Object.freeze({
  ADMIN: 'admin',
  TRAINING_ADMIN: 'trainingAdmin',
  STAFF: 'staff',
  TERMINAL: 'terminal',
});

const STORAGE_KEY = 'portalUser';
const OVERLAY_ID = 'portal-auth-overlay';

export function normalizeAccessProfile(uid, firebaseUser, raw) {
  if (!raw || raw.active !== true || typeof raw.staffId !== 'string' || !raw.staffId) return null;
  const portalRole = Object.values(PORTAL_ROLES).includes(raw.role) ? raw.role : PORTAL_ROLES.STAFF;
  return {
    uid,
    staffId: raw.staffId,
    sid: raw.staffId,
    name: raw.name || firebaseUser.displayName || raw.staffId,
    role: raw.staffRole || '',
    portalRole,
    isAdmin: portalRole === PORTAL_ROLES.ADMIN,
    isTrainingAdmin: portalRole === PORTAL_ROLES.ADMIN || portalRole === PORTAL_ROLES.TRAINING_ADMIN,
    email: firebaseUser.email || '',
  };
}

export function canManageAll(profile) {
  return profile?.portalRole === PORTAL_ROLES.ADMIN;
}

export function canManageTraining(profile) {
  return canManageAll(profile) || profile?.portalRole === PORTAL_ROLES.TRAINING_ADMIN;
}

function ensureOverlay() {
  let overlay = document.getElementById(OVERLAY_ID);
  if (overlay) return overlay;
  const style = document.createElement('style');
  style.textContent = `
    #${OVERLAY_ID}{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:20px;background:#f4f8f6;font-family:"Yu Gothic UI",Meiryo,sans-serif;color:#20352c}
    #${OVERLAY_ID} .portal-auth-card{width:min(460px,100%);padding:28px;border:1px solid #cfe0d8;border-radius:18px;background:#fff;box-shadow:0 18px 50px rgba(30,70,52,.16)}
    #${OVERLAY_ID} h1{margin:0 0 12px;font-size:1.35rem;color:#176b4b}
    #${OVERLAY_ID} p{margin:9px 0;line-height:1.7}
    #${OVERLAY_ID} .portal-auth-note{font-size:.9rem;color:#52655d}
    #${OVERLAY_ID} .portal-auth-error{color:#b3261e;font-weight:700}
    #${OVERLAY_ID} button{width:100%;margin-top:14px;padding:12px 16px;border:0;border-radius:10px;background:#176b4b;color:#fff;font:inherit;font-weight:700;cursor:pointer}
    #${OVERLAY_ID} button.secondary{background:#e8f1ed;color:#174f3c}
    #${OVERLAY_ID} button:disabled{opacity:.6;cursor:wait}
  `;
  document.head.append(style);
  overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = '<div class="portal-auth-card"><h1>ログインを確認しています</h1><p>しばらくお待ちください。</p></div>';
  document.body.append(overlay);
  return overlay;
}

function showCard(title, body, actions = []) {
  const overlay = ensureOverlay();
  const card = document.createElement('div');
  card.className = 'portal-auth-card';
  const heading = document.createElement('h1');
  heading.textContent = title;
  const content = document.createElement('div');
  content.innerHTML = body;
  card.append(heading, content);
  actions.forEach(({ label, className = '', onClick }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.className = className;
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await onClick();
      } catch (error) {
        button.disabled = false;
        showCard('ログインできませんでした', `<p class="portal-auth-error">${escapeHtml(authErrorMessage(error))}</p><p class="portal-auth-note">改善しない場合は、表示された内容を百々さんへ伝えてください。パスワードは伝えないでください。</p>`, actions);
      }
    });
    card.append(button);
  });
  overlay.replaceChildren(card);
}

// Presentation-only diagnostic. Never include a UID, name, email, URL, raw error or token.
const AUTH_NOTICE_CODES = Object.freeze({
  'changed':'PROFILE_CHANGED',
  'access-denied':'ACCESS_DENIED',
  'read-failed':'READ_FAILED',
  'signed-out':'AUTH_ABSENT',
  'AUTH_CHANGED':'AUTH_CHANGED',
  'AUTH_ABSENT':'AUTH_ABSENT',
  'PERMISSION_DENIED':'PERMISSION_DENIED',
  'NETWORK_UNAVAILABLE':'NETWORK_UNAVAILABLE',
  'ABORTED':'ABORTED',
  'TIMEOUT':'TIMEOUT',
  'UNCLASSIFIED':'READ_FAILED',
  'INITIAL_CHECK_FAILED':'INITIAL_CHECK_FAILED',
  'INITIAL_AUTH_ABSENT':'INITIAL_AUTH_ABSENT',
  'CONNECTION_LOST':'CONNECTION_LOST',
  'RESUME_VERIFY':'RESUME_VERIFY',
  'RESUME_PENDING':'RESUME_PENDING',
});
export function authNoticeDetails(reason, pathname, now = new Date()) {
  const code = Object.hasOwn(AUTH_NOTICE_CODES, reason) ? AUTH_NOTICE_CODES[reason] : 'UNCLASSIFIED';
  const leaf = String(pathname || '').split('/').pop();
  const page = ['task-manager.html','meeting-management.html','index.html','attendance.html','attendance-punch.html','shift.html','schedule.html','goal-manager.html','goal-metrics.html','private-metrics.html','loan-management.html','skill.html','labor-management.html','staff-onboarding.html','staff-renewals.html','business-cards.html','portal-members.html','support-chat.html','terminal-setup.html','test-slot-management.html','invoice-supplement.html','training-materials.html','work-rules.html'].includes(leaf) ? leaf : 'portal';
  const timestamp = new Date(now.getTime()+9*60*60*1000).toISOString().replace('Z','+09:00');
  return {code, page, timestamp};
}
function diagnosticNotice(reason) {
  const d = authNoticeDetails(reason, location.pathname);
  return '<p class="portal-auth-note">確認情報（必要な場合は百々さんへ）：<br><code style="overflow-wrap:anywhere;user-select:text">'+escapeHtml(d.code+' | '+d.timestamp+' | '+d.page)+'</code><br>パスワードは伝えないでください。</p>';
}
function stopNotice(reason, detail) {
  // The watcher still decides and enforces the stop exactly as before.
  const code = reason === 'signed-out' || reason === 'read-failed' ? (detail || reason) : reason;
  const guidance = reason === 'changed' || reason === 'access-denied'
    ? '利用許可の変更またはアクセス拒否を検出しました。管理者へ確認し、再読み込みしてください。'
    : reason === 'signed-out'
      ? 'ログイン状態が変更されました。再読み込みして、登録済みのGoogleアカウントを確認してください。'
      : '利用許可の読み取りに失敗しました。通信状況を確認して、再読み込みしてください。';
  return '<p>'+guidance+'</p><p>安全のため、画面を閉じました。</p>'+diagnosticNotice(code);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
}

function authErrorMessage(error) {
  const code = error?.code || '';
  if (code === 'auth/operation-not-allowed') return 'Googleログインがまだ有効化されていません。管理者の切替作業をお待ちください。';
  if (code === 'auth/popup-closed-by-user') return 'ログイン画面が閉じられました。もう一度お試しください。';
  if (code === 'auth/network-request-failed') return '通信できません。インターネット接続を確認してください。';
  return error?.message || 'Googleログイン中にエラーが発生しました。';
}

function waitForAuthUser(auth) {
  return new Promise((resolve, reject) => {
    let unsubscribe, received=false;
    unsubscribe = onAuthStateChanged(auth, user => {
      received=true;
      unsubscribe?.();
      resolve(user);
    }, reject);
    if(received)unsubscribe();
  });
}

function savePortalProfile(profile) {
  const serialized = JSON.stringify(profile);
  sessionStorage.setItem(STORAGE_KEY, serialized);
  localStorage.setItem(STORAGE_KEY, serialized);
  localStorage.removeItem('carmia_passwords');
}

function clearPortalProfile() {
  sessionStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem('carmia_passwords');
}

async function requestGoogleSignIn(auth) {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    if (error?.code === 'auth/popup-blocked' || error?.code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw error;
  }
  location.reload();
}

async function recordAccessRequest(db, user, pageName) {
  await update(ref(db, `portalAccessRequests/${user.uid}`), {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || '',
    pageName,
    lastRequestedAt: serverTimestamp(),
  });
}

let laborServerOffset=0,laborTimeAnchor=Date.now(),laborMonoAnchor=globalThis.performance?.now()||0;
const laborSetTime=ms=>{laborTimeAnchor=ms;laborMonoAnchor=globalThis.performance?.now()||0;};
const laborServerNow=()=>laborTimeAnchor+((globalThis.performance?.now()||0)-laborMonoAnchor);
function effectivePortalMember(raw,state,restricted) {
  const now=laborServerNow();
  if(restricted && raw?.active===true && state?.hrManaged===true && state.state==='active' &&
     state.currentCancelled!==true && state.startAt>now) return raw;
  return effectiveMember(raw,state,now);
}
async function loadApprovedProfile(db, user, restricted) {
  const snapshot = await diagnosticRead('PROFILE',()=>get(ref(db, `portalAccess/users/${user.uid}`)));
  const raw=snapshot.val();const state=lifecycleApplies(raw)?(await diagnosticRead('STAFF_STATE',()=>get(ref(db,'staffLifecycle/'+raw.staffId)))).val():null;
  return normalizeAccessProfile(user.uid,user,effectivePortalMember(raw,state,restricted));
}

export async function startPortalAuth(app, { pageName = document.title } = {}) {
  ensureOverlay();
  const auth = getAuth(app);
  const db = getDatabase(app);
  await setPersistence(auth, browserLocalPersistence);
  try {
    await getRedirectResult(auth);
  } catch (error) {
    showCard('ログインできませんでした', `<p class="portal-auth-error">${escapeHtml(authErrorMessage(error))}</p>`, [
      { label:'Googleアカウントで再試行', onClick:() => requestGoogleSignIn(auth) },
    ]);
  }

  let user = await waitForAuthUser(auth);
  if (!user) {
    clearPortalProfile();
    showCard('カルミアDC ポータル', '<p>登録したGoogleアカウントでログインしてください。</p><p class="portal-auth-note">医院がGoogleアカウントのパスワードを確認することはありません。</p>'+diagnosticNotice('INITIAL_AUTH_ABSENT'), [
      { label:'Googleアカウントでログイン', onClick:() => requestGoogleSignIn(auth) },
    ]);
    user = await new Promise((resolve, reject) => {
      let unsubscribe, received=false;
      unsubscribe = onAuthStateChanged(auth, nextUser => {
        if (!nextUser) return;
        received=true;
        unsubscribe?.();
        resolve(nextUser);
      }, reject);
      if(received)unsubscribe();
    });
  }

  if (!user.providerData.some(provider => provider.providerId === 'google.com')) {
    await signOut(auth);
    clearPortalProfile();
    throw new Error('Googleアカウントでのログインが必要です。');
  }

  laborServerOffset=await new Promise((resolve,reject)=>onValue(ref(db,'.info/serverTimeOffset'),s=>resolve(s.val()||0),reject,{onlyOnce:true}));laborSetTime(Date.now()+(typeof laborServerOffset==='number'?laborServerOffset:0));
  const offServerClock=onValue(ref(db,'.info/serverTimeOffset'),s=>{laborServerOffset=s.val()||0;laborSetTime(Date.now()+(typeof laborServerOffset==='number'?laborServerOffset:0));});
  let profile, onboardingOnly;
  const accessPath = 'onboardingAccess/'+user.uid;
  const ownOnboardingPage = new URL('./staff-onboarding.html',import.meta.url).pathname;
  const isOnboarding = location.pathname === ownOnboardingPage && new URL(location.href).searchParams.get('mode') !== 'review';
  const redirectToOnboarding = () => location.replace(ownOnboardingPage);
  const readAccess=()=>readServerProfile({databaseURL:app.options.databaseURL,user,path:accessPath});
  const refreshOnboardingAccess=async()=>{
    const check=httpsCallable(getFunctions(app,'asia-southeast1'),'staffOnboarding',{timeout:12000});
    await check({action:'status',mode:'self'}).catch(()=>{});
  };
  try {
    const access=await readAccess();
    onboardingOnly=access?.pending===true;
    profile=await loadApprovedProfile(db,user,onboardingOnly);
    if(profile && onboardingOnly && !isOnboarding && typeof access.period==='string') {
      const state=await readServerProfile({databaseURL:app.options.databaseURL,user,path:'staffLifecycle/'+profile.staffId});
      if(state?.currentPeriod===access.period && state.startAt<=laborServerNow() && laborServerNow()<state.endAt) {
        await refreshOnboardingAccess();
        onboardingOnly=(await readAccess())?.pending===true;
      }
    }
  } catch (error) {
    offServerClock();
    clearPortalProfile();
    showCard('利用許可を確認できません', '<p>通信状況を確認して、再読み込みしてください。</p>'+diagnosticNotice('INITIAL_CHECK_FAILED'), [
      { label:'再読み込み', onClick:() => location.reload() },
    ]);
    throw error;
  }
  if (!profile) {
    offServerClock();
    clearPortalProfile();
    await recordAccessRequest(db, user, pageName);
    showCard('登録確認中です', `<p><strong>${escapeHtml(user.email || user.displayName || 'このGoogleアカウント')}</strong> は、まだポータル利用許可に登録されていません。</p><p>初めて利用する方は、下の登録申請フォームで氏名と職種を入力してください。管理者が本人のメールアドレスと登録内容を確認して承認します。申請済みの方は承認をお待ちください。</p><p class="portal-auth-note">許可された後、このページを再読み込みしてください。登録済みの場合は、管理者へ表示内容をご連絡ください。</p>`, [
      { label:'登録申請フォームを開く', onClick:() => location.assign('./google-account-register.html') },
      { label:'別のGoogleアカウントを使う', className:'secondary', onClick:async() => { await signOut(auth); location.reload(); } },
    ]);
    return new Promise(() => {});
  }

  if(onboardingOnly && !isOnboarding) {
    offServerClock();
    clearPortalProfile();
    redirectToOnboarding();
    return new Promise(()=>{});
  }
  savePortalProfile(profile);
  window.portalAuth = Object.freeze({ auth, user, profile });
  window.portalSignOut = signOutPortal;
  document.getElementById(OVERLAY_ID)?.remove();
  const showAccess = pending => {
    const wasPending=onboardingOnly;
    onboardingOnly=pending;
    if(isOnboarding) {
      document.getElementById('back')?.toggleAttribute('hidden', pending);
      const message=document.getElementById('portalAccessMessage');
      if(message && (pending || wasPending)) {
        message.hidden=false;
        message.textContent=pending?'入社日を迎え、必要書類の確認がすべて済むと、ポータルのほかの機能を利用できます。':'入社手続きが完了しました。ポータルのほかの機能を利用できます。';
      }
    }
    else if(pending) {
      window.portalAccessLost=true;
      window.dispatchEvent(new CustomEvent('portalAccessLost'));
      clearPortalProfile();
      redirectToOnboarding();
    }
  };
  showAccess(onboardingOnly);
  const offOnboarding=onValue(ref(db,accessPath),snap=>showAccess(snap.val()?.pending===true),()=>location.reload());
  let observedStart;
  const observeStart=state=>{
    if(!isOnboarding || !onboardingOnly || !state?.hrManaged || state.state!=='active' || state.currentCancelled===true) return;
    const now=laborServerNow();
    if(state.startAt>now) observedStart=state.startAt;
    else if(observedStart===state.startAt && now<state.endAt) {
      observedStart=undefined;
      void refreshOnboardingAccess();
    }
  };

  const lockedElements = new Map();
  const lockForConnection = (reason) => {
    document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close('cancel'));
    // Preserve DOM/form state; unlock only after a fresh server REST read.
    for (const child of document.body.children) {
      if (child.id === OVERLAY_ID) continue;
      if(!lockedElements.has(child)) lockedElements.set(child,{inert:child.inert,visibility:child.style.visibility});
      child.inert = true;
      child.style.visibility = 'hidden';
    }
    showCard(reason==='resume'?'利用許可を再確認しています':'通信が途切れています','<p>入力内容とログイン状態を保持して、操作を一時停止しています。</p><p>サーバーで利用許可を確認でき次第、自動的に再開します。</p>'+diagnosticNotice(reason==='resume'?'RESUME_PENDING':'CONNECTION_LOST'));
  };
  watchPortalSession({
    userId:user.uid, initial:profile,
    normalize:raw => normalizeAccessProfile(user.uid, user, raw),
    subscribe:(next,error)=>{let raw=null,state=null,gotRaw=false,gotState=!['staff','trainingAdmin'].includes(profile.portalRole);const emit=()=>{if(gotRaw&&gotState){next(effectivePortalMember(raw,state,onboardingOnly));observeStart(state);}};const off=onValue(ref(db,`portalAccess/users/${user.uid}`),snap=>{raw=snap.val();gotRaw=true;emit();},error);const offState=gotState?()=>{}:onValue(ref(db,'staffLifecycle/'+profile.staffId),snap=>{state=snap.val();gotState=true;emit();},error);const offClock=watchLaborBoundary({readState:()=>state,emit,clock:laborServerNow,listenResume:cb=>{document.addEventListener('visibilitychange',cb);window.addEventListener('pageshow',cb);return ()=>{document.removeEventListener('visibilitychange',cb);window.removeEventListener('pageshow',cb);};}});return ()=>{off();offState();offClock();};},
    subscribeAuth:next => onAuthStateChanged(auth, next),
    subscribeConnection:next => onValue(ref(db, '.info/connected'), snap => next(snap.val() === true)),
    subscribeResume:next=>{const wake=()=>{if(document.visibilityState!=='hidden')next();};document.addEventListener('visibilitychange',wake);window.addEventListener('pageshow',wake);return ()=>{document.removeEventListener('visibilitychange',wake);window.removeEventListener('pageshow',wake);};},
    suspend:lockForConnection,
    verifying:() => showCard('利用許可を再確認しています','<p>サーバーに接続しています。確認が完了するまで入力内容を保持してお待ちください。</p>'+diagnosticNotice('RESUME_VERIFY')),
    verify:async()=>{const raw=await readServerProfile({databaseURL:app.options.databaseURL,user,onServerTime:laborSetTime});const state=lifecycleApplies(raw)?await readServerProfile({databaseURL:app.options.databaseURL,user,path:'staffLifecycle/'+raw.staffId,onServerTime:laborSetTime}):null;return effectivePortalMember(raw,state,onboardingOnly);},
    resume:() => {
      for(const [child,previous] of lockedElements){child.inert=previous.inert;child.style.visibility=previous.visibility;}
      lockedElements.clear();
      savePortalProfile(profile);
      document.getElementById(OVERLAY_ID)?.remove();
    },
    invalidate:(reason,detail) => {
      window.portalAccessLost = true;
      offServerClock();
      offOnboarding();
      window.dispatchEvent(new CustomEvent('portalAccessLost'));
      clearPortalProfile();
      window.portalAuth = undefined;
      document.body.replaceChildren();
      showCard('利用許可の再確認が必要です', stopNotice(reason,detail), [
        { label:'再読み込み', onClick:() => location.reload() },
      ]);
      void signOut(auth).catch(() => {});
    },
  });
  if(window.portalAccessLost)return new Promise(()=>{});
  window.dispatchEvent(new CustomEvent('portalAuthReady', { detail: profile }));
  return profile;
}

export async function signOutPortal() {
  clearPortalProfile();
  if (window.portalAuth?.auth) await signOut(window.portalAuth.auth);
  location.assign('./index.html');
}
