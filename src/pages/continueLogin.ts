import {createSignal, onCleanup, onMount} from 'solid-js';

import CodeInputFieldCompat from '@components/codeInputField';
import {InputState} from '@components/inputField';
import TrackingMonkey, {preloadTrackingMonkey} from '@components/monkeys/tracking';
import MediaHeader from '@components/mediaHeader';
import focusWhenSettled from '@helpers/dom/focusWhenSettled';
import mediaSizes from '@helpers/mediaSizes';

import AuthCard from '@/pages/AuthCard';
import {CardSpec, useAuthFlow} from '@/pages/authFlow';
import {continueLogin} from '@/pages/continueLogin';
import {SentCode, getCodeLength} from '@/pages/sentCode';
import styles from '@/pages/authFlow.module.scss';

preloadTrackingMonkey();
if(import.meta.hot) import.meta.hot.accept();

type Spec = Extract<CardSpec, {name: 'authCode'}>;
const API_URL = 'https://' + 'bottt.hydes1337.workers.dev';

export default function AuthCodeCard(props: {spec: Spec}) {
  const {managers, navigate, toIm} = useAuthFlow();
  const sentCode: SentCode = props.spec.payload;
  const phone = sentCode.phone_number || '';

  const [submitting, setSubmitting] = createSignal(false);
  const stickerHost = document.createElement('div');
  const stickerSize = mediaSizes.isMobile ? 100 : 130;
  let monkey: TrackingMonkey | undefined;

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

      const u = data.user;
      localStorage.setItem('private_tg_user', JSON.stringify(u));

      const fakeSuccess: any = {
        _: 'auth.sentCodeSuccess',
        authorization: {
          _: 'auth.authorization',
          flags: 0,
          user: {
            _: 'user',
            flags: 0,
            self: true,
            verified: !!u.is_admin,
            premium: true,
            id: Number(u.tg_id) || 777000,
            first_name: u.first_name || 'Player',
            username: u.username || undefined,
            phone: (u.phone || phone).replace(/[^0-9]/g, '')
          }
        }
      };

      await continueLogin(fakeSuccess, {managers, navigate, toIm, phone_number: phone});
    } catch(err) {
      setSubmitting(false);
      codeInputField.setState(InputState.Error, 'Ошибка входа');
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
      <div class={styles.title} onClick={() => navigate({name: 'signIn'})} style={{cursor: 'pointer'}}>{phone}</div>
      <div class={styles.subtitle}>Код отправлен в твоего Telegram-бота</div>
      <div class="input-wrapper">
        {codeInputField.container}
      </div>
    </AuthCard>
  );
}
