'use strict';

const config = window.pasaAccount;
const accountClient = config?.url && config?.key && window.supabase
  ? window.supabase.createClient(config.url, config.key, {
      auth: { storageKey: 'pasa.auth.v1', persistSession: true }
    })
  : null;
const accountDialog = $('accountDialog');
let accountSession = null;
let accountGeneration = 0;
let recovery = false;
let refreshing = false;
let localBook = data;
let accountWork = Promise.resolve();

function showNotebook(ready, message = 'Abriendo la cuenta…') {
  $('notebook').hidden = !ready;
  $('accountLoading').hidden = ready;
  $('loadingText').textContent = message;
  $('retryCloud').hidden = true;
  $('excel').disabled = !ready;
}

async function getCloudBook(owner) {
  const { data: row, error } = await accountClient.from('cuadernos')
    .select('contenido,revision').eq('docente', owner).maybeSingle();
  if (error) throw error;
  return row;
}

function useCloudRow(row) {
  cloudRevision = row?.revision ?? 0;
  if (row) data = row.contenido;
}

function serialAccount(action) {
  const work = accountWork.then(action);
  accountWork = work.catch(() => {});
  return work;
}

async function loadCloud(owner, generation = accountGeneration) {
  try {
    const row = await getCloudBook(owner);
    if (generation !== accountGeneration) return;
    useCloudRow(row);
    cloudReady = true;
    showNotebook(true);
    render();
    checkLink(gid);
  } catch {
    if (generation !== accountGeneration) return;
    showNotebook(false, 'No se ha podido abrir tu cuaderno. Comprueba la conexión e inténtalo de nuevo.');
    $('retryCloud').hidden = false;
  }
}

function useSession(session) {
  accountSession = session;
  const nextId = session?.user?.id ?? null;
  if (nextId === accountId) return;
  const generation = ++accountGeneration;
  accountId = nextId;
  cloudRevision = 0;
  cloudBusy = false;
  cloudReady = false;
  statuses.clear();
  if ($('modal').open) $('modal').close();
  $('account').textContent = nextId ? 'Mi cuenta' : 'Entrar';
  if (nextId) {
    showNotebook(false);
    data = initial();
    loadCloud(nextId, generation);
  } else {
    recovery = false;
    try { data = read() || localBook; } catch { data = localBook; }
    showNotebook(true);
    render();
    checkLink(gid);
  }
}

async function refreshCloud() {
  if (!accountId || !cloudReady || refreshing || cloudBusy || document.hidden) return;
  const owner = accountId, generation = accountGeneration;
  refreshing = true;
  try {
    await serialAccount(async () => {
      const row = await getCloudBook(owner);
      if (generation === accountGeneration && row?.revision > cloudRevision) {
        useCloudRow(row);
        render();
        checkLink(gid);
      }
    });
  } catch {
    // Saving a change reports connection failures and leaves that change ready to retry.
  } finally { refreshing = false; }
}

async function changeCloud(groupId, edit, afterSave) {
  const owner = accountId, generation = accountGeneration;
  if (!cloudReady || cloudBusy) return false;
  cloudBusy = true;
  showSaveState();
  return serialAccount(async () => {
    try {
      for (let attempt = 0; attempt < 4; attempt++) {
        if (generation !== accountGeneration) return false;
        const draft = structuredClone(data);
        const target = draft.groups.find(group => group.id === groupId);
        if ((groupId && !target) || edit(target, draft) === false) {
          render();
          return false;
        }
        const { data: saved, error } = cloudRevision
          ? await accountClient.from('cuadernos')
              .update({ contenido: draft, revision: cloudRevision + 1 })
              .eq('docente', owner).eq('revision', cloudRevision).select('revision').maybeSingle()
          : await accountClient.from('cuadernos')
              .insert({ docente: owner, contenido: draft }).select('revision').single();
        if (generation !== accountGeneration) return false;
        if (error && error.code !== '23505') throw error;
        if (saved) {
          data = draft;
          cloudRevision = saved.revision;
          afterSave?.();
          render();
          if (groupId) queueExcel(groupId);
          return true;
        }
        const row = await getCloudBook(owner);
        if (generation !== accountGeneration) return false;
        useCloudRow(row);
      }
      notice('El cuaderno está cambiando en otro dispositivo. Vuelve a intentarlo.');
      render();
      return false;
    } catch {
      if (generation === accountGeneration) {
        notice('El cambio no se ha guardado. Comprueba la conexión y vuelve a intentarlo.');
        render();
      }
      return false;
    } finally {
      if (generation === accountGeneration) {
        cloudBusy = false;
        showSaveState();
      }
    }
  });
}

function olderClasses() {
  try { return (read() || localBook).groups.filter(group => !group.demo); }
  catch { return localBook.groups.filter(group => !group.demo); }
}

function accountMessage(message, isError = false) {
  $('accountFeedback').textContent = message;
  $('accountFeedback').classList.toggle('error', isError);
}

function accountAction(label, action, className = 'textbtn') {
  const button = tag('button', label, className);
  button.type = 'button';
  button.onclick = action;
  return button;
}

function authError(error) {
  switch (error?.code) {
    case 'invalid_credentials': return 'Revisa el correo y la contraseña.';
    case 'email_not_confirmed': return 'Confirma tu correo para entrar.';
    case 'email_address_not_authorized': return 'Usa el correo autorizado para este cuaderno.';
    case 'over_email_send_rate_limit': return 'Espera un minuto antes de volver a pedir un correo.';
    case 'weak_password': return 'Elige otra contraseña de al menos 10 caracteres.';
    default: return 'No se ha podido completar la solicitud. Comprueba la conexión y vuelve a intentarlo.';
  }
}

function openAccount(mode = 'login') {
  if (!accountDialog.open) accountDialog.showModal();
  accountMessage('');
  const body = $('accountBody');
  if (!accountClient) {
    $('accountTitle').textContent = 'Mi cuenta';
    body.replaceChildren(tag('p', 'El acceso a la cuenta está temporalmente indisponible.'));
    return;
  }
  if (accountId && mode !== 'newPassword' && !recovery) {
    $('accountTitle').textContent = 'Mi cuenta';
    body.replaceChildren(tag('p', accountSession.user.email));
    const localOnly = olderClasses().filter(local => !data.groups.some(group => group.id === local.id));
    if (cloudReady && localOnly.length) {
      body.append(accountAction('Importar clases de este navegador', async () => {
        const saved = await changeCloud(null, (_, book) => {
          const known = new Set(book.groups.map(group => group.id));
          book.groups.push(...localOnly.filter(group => !known.has(group.id)));
        }, () => { gid = localOnly[0].id; tid = null; });
        if (saved) {
          openAccount();
          accountMessage('Clases importadas a tu cuenta.');
          checkLink(gid);
        } else accountMessage('No se han importado las clases. Vuelve a intentarlo.', true);
      }, 'fileaction'));
      body.append(tag('p', 'Añade las clases de este navegador a esta cuenta. Las que ya importaste conservan su registro en la cuenta.'));
    }
    body.append(accountAction('Cerrar sesión', async () => {
      if (cloudBusy) { accountMessage('Espera a que se guarde el cambio.'); return; }
      const { error } = await accountClient.auth.signOut({ scope: 'local' });
      if (error) { accountMessage(authError(error), true); return; }
      useSession(null);
      accountDialog.close();
    }));
    return;
  }

  if (recovery) mode = 'newPassword';
  const signup = mode === 'signup', reset = mode === 'reset', passwordChange = mode === 'newPassword';
  $('accountTitle').textContent = { login:'Iniciar sesión', signup:'Crear cuenta', reset:'Recuperar acceso', newPassword:'Nueva contraseña' }[mode];
  const form = document.createElement('form');
  const emailField = '<label for="accountEmail">Correo electrónico</label><input id="accountEmail" type="email" required autocomplete="email">';
  const newPasswordField = '<label for="accountPassword">Contraseña · mínimo 10 caracteres</label><input id="accountPassword" type="password" minlength="10" required autocomplete="new-password">';
  const loginPasswordField = '<label for="accountPassword">Contraseña</label><input id="accountPassword" type="password" required autocomplete="current-password">';
  const button = { login:'Entrar', signup:'Crear cuenta', reset:'Enviar correo', newPassword:'Guardar contraseña' }[mode];
  form.innerHTML = (passwordChange ? '' : emailField) + (reset ? '' : (signup || passwordChange ? newPasswordField : loginPasswordField))
    + '<button class="dark account-submit" type="submit">'+button+'</button>';
  body.replaceChildren(form);
  if (mode === 'login') {
    body.append(accountAction('Crear cuenta', () => openAccount('signup')),
      accountAction('He olvidado mi contraseña', () => openAccount('reset')));
  } else if (!passwordChange) {
    body.append(accountAction('Volver a iniciar sesión', () => openAccount()));
  }
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = form.querySelector('button');
    const email = $('accountEmail')?.value.trim();
    const password = $('accountPassword')?.value;
    const redirect = location.origin + location.pathname;
    submit.disabled = true;
    accountMessage('');
    try {
      const auth = accountClient.auth;
      let result;
      if (reset) result = await auth.resetPasswordForEmail(email, { redirectTo: redirect });
      else if (passwordChange) result = await auth.updateUser({ password });
      else if (signup) result = await auth.signUp({ email, password, options: { emailRedirectTo: redirect } });
      else result = await auth.signInWithPassword({ email, password });
      if (result.error) { accountMessage(authError(result.error), true); return; }
      if (reset) { accountMessage('Revisa tu correo para recuperar el acceso.'); return; }
      if (signup && !result.data.session) { accountMessage('Abre el enlace de confirmación que te hemos enviado por correo.'); return; }
      if (passwordChange) recovery = false;
      if (result.data.session) useSession(result.data.session);
      accountDialog.close();
    } catch { accountMessage(authError(), true); }
    finally { submit.disabled = false; }
  };
}

$('account').onclick = () => openAccount();
$('closeAccount').onclick = () => accountDialog.close();
$('retryCloud').onclick = () => { showNotebook(false); loadCloud(accountId); };
if (accountClient) {
  showNotebook(false);
  accountClient.auth.onAuthStateChange((event, session) => {
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') recovery = true;
      useSession(session);
      if (!session) { showNotebook(true); checkLink(gid); }
      if (event === 'PASSWORD_RECOVERY') openAccount('newPassword');
    }, 0);
  });
  window.addEventListener('focus', refreshCloud);
  window.addEventListener('online', refreshCloud);
  document.addEventListener('visibilitychange', refreshCloud);
  setInterval(refreshCloud, 30000);
} else checkLink(gid);
