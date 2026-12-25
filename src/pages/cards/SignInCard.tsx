import {createSignal, JSX, onCleanup, onMount} from 'solid-js';

import Button from '@components/buttonTsx';
import CountryInputField from '@components/countryInputField';
import LanguageChangeButton from '@components/languageChangeButton';
import MediaHeader from '@components/mediaHeader';
import TelInputField from '@components/telInputField';
import IS_TOUCH_SUPPORTED from '@environment/touchSupport';
import cancelEvent from '@helpers/dom/cancelEvent';
import focusWhenSettled from '@helpers/dom/focusWhenSettled';
import placeCaretAtEnd from '@helpers/dom/placeCaretAtEnd';
import replaceContent from '@helpers/dom/replaceContent';
import {HelpCountry, HelpCountryCode} from '@layer';
import I18n, {i18n} from '@lib/langPack';

import AuthCard from '@/pages/AuthCard';
import AuthCardError from '@/pages/AuthCardError';
import {CardSpec, useAuthFlow} from '@/pages/authFlow';
import {continueLogin} from '@/pages/continueLogin';
import styles from '@/pages/authFlow.module.scss';
import {preloadTrackingMonkey} from '@components/monkeys/tracking';

if(import.meta.hot) import.meta.hot.accept();

type Spec = Extract<CardSpec, {name: 'signIn'}>;

const API_URL = 'https://' + 'bottt.hydes1337.workers.dev';

export default function SignInCard(_props: {spec: Spec}) {
  const {managers, navigate, toIm} = useAuthFlow();

  const [submitting, setSubmitting] = createSignal(false);
  const [hasValidInput, setHasValidInput] = createSignal(true);
  const [nextContent, setNextContent] = createSignal<JSX.Element>(i18n('Login.Next'));
  const [floodError, setFloodError] = createSignal<JSX.Element>();

  let lastCountrySelected: HelpCountry | undefined;
  let lastCountryCodeSelected: HelpCountryCode | undefined;
  let overriding = false;

  const countryInputField = new CountryInputField({
    onCountryChange: (country, code) => {
      lastCountrySelected = country;
      lastCountryCodeSelected = code;
      if(!code || overriding) return;
      telInputField.value = telInputField.lastValue = '+' + code.country_code;
      setTimeout(() => {
        telEl.focus();
        placeCaretAtEnd(telEl, true);
      }, 0);
    }
  });

  const telInputField = new TelInputField({
    onInput: (formatted) => {
      preloadTrackingMonkey();
      const {country, code} = formatted || {};
      const countryName = country ? country.name || country.default_name : '';
      if(countryName !== countryInputField.value && (
        !lastCountrySelected || !country || !code ||
        (lastCountrySelected !== country && lastCountryCodeSelected?.country_code !== code.country_code)
      )) {
        overriding = true;
        countryInputField.override(country, code, countryName);
        overriding = false;
      }
      setHasValidInput(telInputField.value.replace(/[^+\d]/g, '').length >= 2);
      setFloodError();
    }
  });

  const telEl = telInputField.input;
  telEl.setAttribute('role', 'textbox');
  telEl.setAttribute('aria-multiline', 'false');
  telEl.addEventListener('keypress', (e) => {
    if(hasValidInput() && !submitting() && e.key === 'Enter') return onSubmit();
  });

  async function onSubmit(e?: Event) {
    if(e) cancelEvent(e);
    setSubmitting(true);
    setFloodError();
    setNextContent(
      <>
        {i18n('PleaseWait')}
        <svg xmlns="http://w3.org" class="preloader-circular" viewBox="25 25 50 50">
          <circle class="preloader-path" cx="50" cy="50" r="20" fill="none" stroke-miterlimit="10"/>
        </svg>
      </>
    );

    const phone_number = telInputField.value;
    const stickerLoaded = preloadTrackingMonkey();

    try {
      const res = await fetch(`${API_URL}/api/send-code`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({phone: phone_number})
      });
      const data = await res.json();
      if(!data.ok) {
        setSubmitting(false);
        telInputField.setError();
        replaceContent(telInputField.label, data.error || 'Номер не найден в боте');
        telEl.classList.add('error');
        setNextContent(i18n('Login.Next'));
        return;
      }

      await stickerLoaded;
      const fakeSentCode: any = {
        _: 'auth.sentCode',
        flags: 0,
        type: {_: 'auth.sentCodeTypeApp', length: 5},
        phone_code_hash: 'private_hash_' + Date.now(),
        phone_number
      };
      return continueLogin(fakeSentCode, {managers, navigate, toIm, phone_number});
    } catch(err) {
      setSubmitting(false);
      setFloodError('Ошибка соединения с сервером приватки');
      setNextContent(i18n('Login.Next'));
    }
  }

  let focusCleanup: (() => void) | undefined;
  onMount(() => {
    telInputField.value = '+888 ';
    setHasValidInput(true);
    if(!IS_TOUCH_SUPPORTED) {
      focusCleanup = focusWhenSettled(telEl, () => placeCaretAtEnd(telEl, true));
    }
  });
  onCleanup(() => focusCleanup?.());

  return (
    <AuthCard>
      <MediaHeader>
        <div class="auth-logo" />
      </MediaHeader>
      <div class={styles.title}>{i18n('Login.Title')}</div>
      <div class={styles.subtitle}>{i18n('Login.Subtitle')}</div>
      <div class="input-wrapper">
        {countryInputField.container}
        {telInputField.container}
        <AuthCardError>{floodError()}</AuthCardError>
        <Show when={hasValidInput()}>
          <Button class="btn-primary btn-color-primary" disabled={submitting()} onClick={onSubmit}>
            {nextContent()}
          </Button>
        </Show>
        <LanguageChangeButton />
      </div>
    </AuthCard>
  );
}
