
type LoginProps = {
  loading: boolean
  error: string
  onGoogleLogin: () => void
}

function Login({
  loading,
  error,
  onGoogleLogin,
}: LoginProps) {
  return (
    <section className="login">
      <div className="panel card">
        <div className="eyebrow">InnoClass</div>

        <h1>Log in</h1>

        <p className="sub">
          Welcome back. Sign in with your Google account.
        </p>

        <p className="sub">
          New accounts start as Student. Teachers can activate
          their role using an invitation code after signing in.
        </p>

        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}

        <button
          className="btn w"
          type="button"
          onClick={onGoogleLogin}
          disabled={loading}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 48 48"
            aria-hidden="true"
          >
            <path
              fill="#4285F4"
              d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"
            />
            <path
              fill="#34A853"
              d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"
            />
            <path
              fill="#FBBC05"
              d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8z"
            />
            <path
              fill="#EA4335"
              d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3c1.6-4.8 6.1-8.3 11.4-8.3z"
            />
          </svg>
          {loading ? 'Please wait...' : 'Continue with Google'}
        </button>
      </div>
    </section>
  )
}

export default Login
