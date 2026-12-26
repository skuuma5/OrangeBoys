"use client"

import Link from "next/link"
import { Eye, EyeOff, Github } from "lucide-react"
import { motion } from "framer-motion"
import { signIn } from "next-auth/react"
import { FormEvent, useState } from "react"
import LiquidEther from "@/components/LiquidEther"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError("")

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    })

    setLoading(false)

    if (result?.error) {
      setError("Invalid email or password")
    } else {
      const rawCallback = new URLSearchParams(window.location.search).get("callbackUrl")
      const safeTarget =
        rawCallback && rawCallback.startsWith("/") && !rawCallback.startsWith("//")
          ? rawCallback
          : "/profile"
      window.location.href = safeTarget
    }
  }

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-black">

      {/* LiquidEther Background */}
      <div className="fixed inset-0 z-0 pointer-events-auto">
        <LiquidEther
          colors={["#dc7d31", "#f97316", "#ff8700"]}
          mouseForce={20}
          cursorSize={100}
          persistence={0.75}
          autoDemo
          autoSpeed={0.5}
          autoIntensity={2.2}
          intensity={1}
          viscosity={0}
          resolution={0.3}
          clickBurst
          bounceEdges={false}
          intro
          lightMode={false}
          backgroundColor="transparent"
          style={{
            width: "100%",
            height: "100%",
          }}
        />
      </div>

      {/* Dark overlay for readability */}
      <div className="fixed inset-0 z-[1] bg-black/25 pointer-events-none" />

      {/* Login Content */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md px-6 py-10"
      >
        <div className="flex flex-col items-center mb-8">
          <Link href="/" aria-label="OrangeBoys home" className="mb-6 flex items-center">
            <img
              src="/OrangeBoys-Logo-removebg.png"
              alt="OrangeBoys"
              className="h-14 w-14 object-contain"
            />
          </Link>

          <h2 className="text-2xl font-bold text-white">
            Welcome Back
          </h2>

          <p className="text-gray-400 mt-2 text-center">
            Sign in to continue your cinematic journey
          </p>
        </div>

        <div className="glassmorphism p-8 rounded-3xl space-y-6">

          <form className="space-y-4" onSubmit={handleSubmit}>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-300 ml-1">
                Email Address
              </label>

              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="demo@orangeboys.com"
                required
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-primary/50 transition-all"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center ml-1">
                <label className="text-sm font-medium text-gray-300">
                  Password
                </label>

                <Link
                  href="/forgot-password"
                  className="text-xs text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-4 pr-11 py-3 text-white outline-none focus:border-primary/50 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 transition-colors hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">
                {error}
              </p>
            )}

            <button
              disabled={loading}
              className="w-full bg-primary text-white py-3 rounded-xl font-bold hover:bg-primary/90 transition-all orange-glow mt-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Signing in…" : "Sign In"}
            </button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-white/10"></span>
            </div>

            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-black/50 px-2 text-gray-500 backdrop-blur-sm">
                Or continue with
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => signIn("github", { callbackUrl: "/profile" })}
              className="flex items-center justify-center gap-2 bg-white/5 border border-white/10 py-2.5 rounded-xl hover:bg-white/10 transition-all"
            >
              <Github className="h-5 w-5" />
              <span className="text-sm font-medium">GitHub</span>
            </button>

            <button
              type="button"
              onClick={() => signIn("google", { callbackUrl: "/profile" })}
              className="flex items-center justify-center gap-2 bg-white/5 border border-white/10 py-2.5 rounded-xl hover:bg-white/10 transition-all"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M21.35 12.2c0-.74-.07-1.45-.2-2.14H12v4.05h5.24a4.48 4.48 0 0 1-1.94 2.94v2.8h3.14c1.84-1.69 2.91-4.18 2.91-7.65z" />
                <path fill="#34A853" d="M12 22c2.62 0 4.82-.86 6.44-2.35l-3.14-2.44c-.87.58-1.98.92-3.3.92-2.53 0-4.67-1.71-5.44-4.01H3.32v2.52A10 10 0 0 0 12 22z" />
                <path fill="#FBBC05" d="M6.56 14.12A6 6 0 0 1 6.25 12c0-.74.13-1.46.31-2.12V7.36H3.32A10 10 0 0 0 2 12c0 1.62.39 3.16 1.32 4.64l3.24-2.52z" />
                <path fill="#EA4335" d="M12 5.87c1.43 0 2.71.49 3.72 1.46l2.79-2.79A9.61 9.61 0 0 0 12 2a10 10 0 0 0-8.68 5.36l3.24 2.52C7.33 7.58 9.47 5.87 12 5.87z" />
              </svg>

              <span className="text-sm font-medium">Google</span>
            </button>
          </div>
        </div>

        <p className="text-center mt-8 text-sm text-gray-400">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="text-primary font-bold hover:underline"
          >
            Sign up for free
          </Link>
        </p>
      </motion.div>
    </div>
  )
}
