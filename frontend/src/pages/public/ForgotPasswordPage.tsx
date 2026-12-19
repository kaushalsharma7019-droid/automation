import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Info } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Button, Input } from '../../components/ui';
import { AuthLayout } from './LoginPage';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [responseMsg, setResponseMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResponseMsg('');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setResponseMsg(res.message);
    } catch (err: any) {
      setError(err?.message || 'Unable to process request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Reset your password" subtitle="Enter your account email to request a reset link.">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-control border border-error/30 bg-error-soft p-3 text-xs text-error">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {responseMsg && (
          <div role="status" className="flex items-start gap-2 rounded-control border border-primary/25 bg-primary-soft p-3 text-xs text-ink">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
            <span>{responseMsg}</span>
          </div>
        )}
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <Button type="submit" loading={loading} className="w-full" size="lg">
          Send reset link
        </Button>
      </form>
      <p className="mt-5 text-center text-xs text-ink-secondary">
        Remembered your password?{' '}
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
