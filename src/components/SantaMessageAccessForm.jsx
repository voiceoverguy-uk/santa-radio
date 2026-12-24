import { isTrackerNative } from '../lib/trackerNative.js';
import StoreReviewAccess from './StoreReviewAccess.jsx';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import SantaMessageAccessCard from './SantaMessageAccessCard.jsx';
import { useSantaMessageAccess } from './SantaMessageAccessProvider.jsx';
import { ACCESS_REQUEST_TIMEOUT_MS, MessageAccessError, submitMessageAccess, validateAccessFields } from '../lib/santaMessageAccess.js';

const emptyFields = { FIRSTNAME: '', LASTNAME: '', EMAIL: '', studio_check: '' };

export default function SantaMessageAccessForm({ variant = 'inline', children, onAccepted, onPrivacyNavigate, keepInPlace = false, selectedChildName = '', pulseSubmit = false }) {
  const [fields, setFields] = useState(emptyFields);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [verification, setVerification] = useState(null);
  const [code, setCode] = useState('');
  const formRef = useRef(null);
  const requestRef = useRef(null);
  const { grantAccess } = useSantaMessageAccess();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => () => {
    requestRef.current?.abort();
    requestRef.current = null;
  }, []);

  const focusInvalid = fieldErrors => {
    const field = Object.keys(fieldErrors)[0];
    if (field) requestAnimationFrame(() => formRef.current?.elements.namedItem(field)?.focus());
  };
  const onChange = (field, value) => {
    if (requestRef.current) return;
    setFields(previous => ({ ...previous, [field]: value }));
    setErrors(previous => ({ ...previous, [field]: undefined }));
    setError('');
  };
  const onSubmit = async event => {
    event.preventDefault();
    if (requestRef.current) return;
    // Autofill/password managers may update the DOM without React change events.
    // Keep inputs uncontrolled so editing one field cannot erase another's
    // autofill, and snapshot every actual value (including the trap) on submit.
    const data = new FormData(event.currentTarget);
    const submitted = Object.fromEntries(Object.keys(emptyFields).map(name => [name, data.get(name) ?? '']));
    submitted.marketingOptIn = !isTrackerNative(navigator.userAgent) && data.get('marketingOptIn') === 'on';
    setFields(submitted);
    const validation = verification ? (/^\d{6}$/.test(code) ? {} : { code: 'Enter the six-digit code from your email.' }) : validateAccessFields(submitted);
    setErrors(validation);
    setError('');
    if (Object.keys(validation).length) {
      setError('Please check the highlighted details.');
      focusInvalid(validation);
      return;
    }
    if (submitted.studio_check) {
      setError('Your details could not be submitted. Please try again.');
      return;
    }
    const controller = new AbortController();
    requestRef.current = controller;
    let timedOut = false;
    const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, ACCESS_REQUEST_TIMEOUT_MS);
    setPending(true);
    try {
      const result = await submitMessageAccess(verification
        ? { action: 'confirm-code', verificationId: verification, code }
        : submitted, controller.signal);
      if (requestRef.current !== controller) return;
      controller.signal.throwIfAborted();
      if (result.state === 'verification') {
        setVerification(result.verificationId); setCode('');
        requestAnimationFrame(() => formRef.current?.elements.namedItem('code')?.focus());
        return;
      }
      grantAccess(submitted.FIRSTNAME, result.marketingStatus);
      onAccepted?.();
      setFields(emptyFields);
      // Never follow Brevo's optional legacy external redirect.
      // Already on the maker: retain the requested name and tracking query.
      // Homepage submissions still open the standalone maker as before.
      if (!keepInPlace && location.pathname !== '/free-santa-message') navigate('/free-santa-message');
    } catch (failure) {
      if (requestRef.current !== controller) return;
      if (failure instanceof MessageAccessError) {
        setErrors(failure.fieldErrors);
        setError(failure.message);
        focusInvalid(failure.fieldErrors);
      } else {
        setError(timedOut
          ? 'The recording studio took too long to respond. Your details are still here; please try again.'
          : 'We couldn’t reach the recording studio. Check your connection and try again.');
      }
    } finally {
      clearTimeout(timeout);
      if (requestRef.current === controller) {
        requestRef.current = null;
        setPending(false);
      }
    }
  };
  const restart = () => {
    if (pending) return;
    setVerification(null); setCode(''); setError(''); setErrors({});
    requestAnimationFrame(() => formRef.current?.elements.namedItem('EMAIL')?.focus());
  };
  return <><SantaMessageAccessCard verification={verification} code={code} onCodeChange={setCode} onRestart={restart} {...{ fields, errors, error, pending, onChange, onSubmit, formRef, variant, onPrivacyNavigate, selectedChildName, pulseSubmit }} />
    {variant === 'offer' && !(typeof navigator !== 'undefined' && isTrackerNative(navigator.userAgent))
      ? (!verification && children)
      : <StoreReviewAccess onAccepted={onAccepted} />}
  </>;
}
