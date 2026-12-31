import axios from 'axios';
import { useState } from 'react';
import * as Yup from 'yup';
import Turnstile from './Turnstile';

const api = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.thetrickbook.com/api';

export const ContactSchema = Yup.object().shape({
  name: Yup.string().trim().max(120).required('Name is required'),
  email: Yup.string().trim().email('Invalid email').required('Email is required'),
  message: Yup.string().trim().max(5000).required('Message is required'),
});

export function useContactForm(onSuccess, onError) {
  const [token, setToken] = useState('');
  const [attempt, setAttempt] = useState(0);

  async function submit(values, { resetForm }) {
    if (!token) return onError('Complete the security check before sending.');
    try {
      await axios.post(`${api}/contact/send-email`, { ...values, turnstileToken: token });
      resetForm();
      onSuccess();
    } catch (err) {
      onError(err.response?.data?.error || 'Could not send your message. Please try again.');
    } finally {
      setToken('');
      setAttempt((n) => n + 1);
    }
  }

  return {
    ready: !!token,
    challenge: <Turnstile key={attempt} action="contact" onToken={setToken} />,
    submit,
  };
}
