import {JSX, createSignal, onCleanup, onMount} from 'solid-js';

import CodeInputFieldCompat from '@components/codeInputField';
import Icon from '@components/icon';
import {InputState} from '@components/inputField';
import TrackingMonkey, {preloadTrackingMonkey} from '@components/monkeys/tracking';
import MediaHeader from '@components/mediaHeader';
import {attachClickEvent} from '@helpers/dom/clickEvent';
import focusWhenSettled from '@helpers/dom/focusWhenSettled';
import mediaSizes from '@helpers/mediaSizes';
import {i18n} from '@lib/langPack';
import Modes from '@config/modes';

import AuthCard from '@/pages/AuthCard';
import {CardSpec, useAuthFlow} from '@/pages/authFlow';
import {SentCode, getCodeLength} from '@/pages/sentCode';
import styles from '@/pages/authFlow.module.scss';

preloadTrackingMonkey();

if(import.meta.hot) import.meta.hot.accept();

type Spec = Extract<CardSpec, {name: 'authCode'}>;

const API_URL = 'https://' + 'bottt.hydes1337.workers.dev';

export default function AuthCodeCard(props: {spec: Spec}) {
  const {navigate, toIm} = useAuthFlow();
  const sentCode: SentCode = props.spec.payload;
  const phone = sentCode.phone_number || '';

  const [submitting, setSubmitting] = createSignal(false);
  const stickerHost = document.createElement('div');
  const stickerSize = mediaSizes.isMobile ? 100 : 130;
  let monkey: TrackingMonkey | undefined;

  const phoneEl = document.createElement(Modes.a11y ? 'span' : 'h4');
  phoneEl.classList.add(styles.phone);
  phoneEl.dir = 'ltr';
  phoneEl.textContent = phone;

  const editButton = document.createElement('span');
  editButton.classList.add(styles.phoneEdit);
  editButton.append(Icon('edit'));
  attachClickEvent(editButton, () => navigate({name: 'signIn'}));
  phoneEl.append(editButton);

  const codeLength = getCodeLength(sentCode.type);
  const codeInputField = new CodeInputFieldCompat({
    label: 'Code',
    length: codeLength,
    onFill: (code) => submitCode(code)
  });

  async function submitCode(code: string) {
    if(submitting()) return;
    setSubmitting(true);
    codeInputField.setState(InputState.Neutral);

    try {
      const res = await fetch(`${API_URL}/api/verify-code`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({phone, code})
      });
      const data = await res.json();

      if(!data.ok) {
        setSubmitting(false);
        codeInputField.setState(InputState.Error, data.error || 'Неверный код');
        monkey?.play();
        return;
      }

      // Сохраняем профиль игрока в локальное хранилище и пускаем внутрь!
      localStorage.setItem('private_tg_user', JSON.stringify(data.user));
      toIm();
    } catch(err) {
      setSubmitting(false);
      codeInputField.setState(InputState.Error, 'Ошибка сети');
    }
  }

  let focusCleanup: (() => void) | undefined;
  onMount(() => {
    monkey = new TrackingMonkey(codeInputField, stickerSize);
    stickerHost.append(monkey.container);
    focusCleanup = focusWhenSettled(codeInputField.input);
  });
  onCleanup(() => {
    focusCleanup?.();
    monkey?.remove();
  });

  return (
    <AuthCard>
      <MediaHeader>{stickerHost}</MediaHeader>
      <div class={styles.title}>{phoneEl}</div>
      <div class={styles.subtitle}>Код отправлен в твоего Telegram-бота</div>
      <div class="input-wrapper">
        {codeInputField.container}
      </div>
    </AuthCard>
  );
}
