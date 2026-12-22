import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { authApi } from './api';
import { useSession } from './SessionProvider';

export function useLogin() {
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [missing, setMissing] = useState(false);

  const login = useMutation({
    mutationFn: async () => {
      const { token } = await authApi.logIn(email.trim(), password);
      await signIn(token);
    },
  });

  const submit = () => {
    const incomplete = !email.trim() || !password;
    setMissing(incomplete);
    if (!incomplete && !login.isPending) login.mutate();
  };

  return {
    email,
    setEmail,
    password,
    setPassword,
    submit,
    busy: login.isPending,
    error: missing ? 'Enter your email and password.' : login.error?.message,
  };
}
