'use client';

let confirmationOpen = false;

/** Styled app confirmation with browser focus containment and no OS dialog. */
export async function confirmAction(
  message: string,
  title = 'Confirmar acción',
  confirmLabel = 'Confirmar',
): Promise<boolean> {
  if (confirmationOpen) return false;
  confirmationOpen = true;
  return new Promise((resolve) => {
    const previous = document.activeElement;
    const dialog = document.createElement('dialog');
    const titleId = `confirmation-${crypto.randomUUID()}`;
    dialog.className =
      'renova-confirm-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-2xl dark:border-zinc-800 dark:bg-dark dark:text-white';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', titleId);
    const heading = document.createElement('h2');
    heading.id = titleId;
    heading.className = 'text-xl font-bold';
    heading.textContent = title;
    const description = document.createElement('p');
    description.className =
      'mt-3 whitespace-pre-line text-sm leading-6 text-zinc-600 dark:text-zinc-300';
    description.textContent = message;
    const actions = document.createElement('div');
    actions.className = 'mt-6 flex flex-wrap justify-end gap-3';
    const back = document.createElement('button'),
      confirm = document.createElement('button');
    back.type = confirm.type = 'button';
    back.className = 'btn btn-outline-secondary min-h-11';
    confirm.className = 'btn btn-primary min-h-11';
    back.textContent = 'Volver';
    confirm.textContent = confirmLabel;
    const finish = (accepted: boolean) => {
      dialog.close();
      dialog.remove();
      confirmationOpen = false;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
      resolve(accepted);
    };
    back.onclick = () => finish(false);
    confirm.onclick = () => finish(true);
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finish(false);
    });
    actions.append(back, confirm);
    dialog.append(heading, description, actions);
    document.body.append(dialog);
    dialog.showModal();
    back.focus();
  });
}
