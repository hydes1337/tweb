import {toastNew} from '@components/toast';
import {AuthSentCode} from '@layer';

import type {AuthFlowContextValue, CardSpec} from '@/pages/authFlow';
import {SentCode, sentCodeToCardSpec, withPhoneNumber} from '@/pages/sentCode';

export type LoginContinuation = {
  managers: AuthFlowContextValue['managers'],
  navigate: (spec: CardSpec) => void,
  toIm: () => void | Promise<void>,
  phone_number: string,
  phone_code_hash?: string,
  onSentCode?: (sentCode: SentCode) => void
};

export async function continueLogin(answer: AuthSentCode, flow: LoginContinuation): Promise<void> {
  if(answer._ !== 'auth.sentCodeSuccess') {
    const sentCode = withPhoneNumber(answer, flow.phone_number);
    (flow.onSentCode ?? ((code) => flow.navigate(sentCodeToCardSpec(code))))(sentCode);
    return;
  }

  const {authorization} = answer;
  if(authorization._ === 'auth.authorization') {
    await flow.managers.apiManager.setUser(authorization.user);
    await flow.toIm();
    return;
  }

  if(flow.phone_code_hash) {
    flow.navigate({
      name: 'signUp',
      payload: {phone_number: flow.phone_number, phone_code_hash: flow.phone_code_hash}
    });
    return;
  }

  toastNew({langPackKey: 'Error.AnError'});
  flow.navigate({name: 'signIn'});
}
