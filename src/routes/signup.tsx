import { useState } from "react"
import { supabase } from "../integrations/supabase/client"

export default function Signup() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  async function handleSignup() {
    const { error } = await supabase.auth.signUp({
      email: email,
      password: password,
    })
    if (error) alert(error.message)
    else alert("Account Banla! Aata Login Kar!")
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>Sign Up</h1>
      <input placeholder="Email Tak" onChange={(e) => setEmail(e.target.value)} />
      <br /><br />
      <input type="password" placeholder="Password Tak" onChange={(e) => setPassword(e.target.value)} />
      <br /><br />
      <button onClick={handleSignup}>Create Account</button>
    </div>
  )
}
