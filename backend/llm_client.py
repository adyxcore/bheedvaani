import os
import requests

# Groq OpenAI-compatible API Endpoint
API_URL = "https://api.groq.com/openai/v1/chat/completions"

def _call_groq(system_prompt: str, user_prompt: str, fallback: str) -> str:
    """Shared Groq API caller with fallback."""
    token = os.environ.get("GROQ_API_KEY")
    if not token:
        return fallback
    
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }
    
    payload = {
        "model": "llama-3.1-8b-instant",
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ],
        "temperature": 0.3,
        "max_tokens": 70
    }
    
    try:
        resp = requests.post(API_URL, headers=headers, json=payload, timeout=5.0)
        resp.raise_for_status()
        data = resp.json()
        if "choices" in data and data["choices"]:
            return data["choices"][0]["message"]["content"].strip().replace('"', '').replace("'", "")
        return fallback
    except Exception as e:
        print(f"Groq API Error: {e}")
        return fallback


def generate_dispatch(bottleneck_zone: str, severity: float, 
                      recommended_gate: str = None, gate_density_pct: int = None,
                      compliance_trend: str = "Unknown") -> str:
    """
    Confirmed-bottleneck dispatch — density has already crossed the critical threshold.
    Includes specific gate recommendation with current density.
    """
    gate_info = ""
    if recommended_gate:
        pct_str = f", currently at {gate_density_pct}% capacity" if gate_density_pct is not None else ""
        gate_info = f"Recommended alternate: {recommended_gate}{pct_str}."

    fallback = (
        f"Zone {bottleneck_zone}: Density critical (severity {severity:.1f}). "
        f"Redirect to {recommended_gate}{f' — currently at {gate_density_pct}% capacity' if gate_density_pct is not None else ''}. "
        f"Reroute incoming flow immediately."
    ) if recommended_gate else (
        f"Zone {bottleneck_zone}: Density critical (severity {severity:.1f}). Reroute incoming flow immediately."
    )

    system_prompt = (
        "You are a public safety automated dispatch system for a massive crowd event.\n"
        "Generate a short, plain-language radio instruction (1-2 sentences) for ground staff.\n"
        "Tone: Direct, factual, calm. No exclamation points. No marketing language.\n"
        "Always name the specific recommended gate in your instruction."
    )
    user_prompt = (
        "CONFIRMED BOTTLENECK — density threshold exceeded.\n"
        f"Zone: {bottleneck_zone}\n"
        f"Severity: {severity:.1f}\n"
        f"{gate_info}\n"
        f"Compliance trend: {compliance_trend}\n"
        "Generate an immediate dispatch instruction naming the specific gate to redirect to."
    )
    return _call_groq(system_prompt, user_prompt, fallback)


def generate_predictive_dispatch(
    zone: str,
    current_density: float,
    ticks_until: float,
    confidence: str,
    recommended_gate: str = None,
    gate_density_pct: int = None
) -> str:
    """
    Predictive dispatch — density is RISING but not yet critical.
    Includes specific gate recommendation.
    """
    urgency_str = (
        "in under 15 ticks" if ticks_until < 15 else
        "within the next 30 ticks" if ticks_until < 30 else
        "within the next 50 ticks"
    )
    conf_str = confidence.capitalize()

    gate_info = ""
    if recommended_gate:
        pct_str = f" (currently at {gate_density_pct}% capacity)" if gate_density_pct is not None else ""
        gate_info = f"Recommended alternate: {recommended_gate}{pct_str}."

    fallback = (
        f"Zone {zone}: Density rising at {current_density:.2f} — "
        f"projected critical {urgency_str}. "
        f"Redirect to {recommended_gate}{f' — currently at {gate_density_pct}% capacity' if gate_density_pct is not None else ''} now ({conf_str} confidence)."
    ) if recommended_gate else (
        f"Zone {zone}: Density rising, currently at {current_density:.2f} — "
        f"projected critical {urgency_str}. "
        f"Recommend early reroute now ({conf_str} confidence)."
    )

    system_prompt = (
        "You are a public safety automated dispatch system for a massive crowd event.\n"
        "Generate a short, plain-language preemptive warning (1-2 sentences) for ground staff.\n"
        "Tone: Calm, advisory, factual. This is an early warning, not an active crisis.\n"
        "Do NOT say the zone is already critical. Always name the specific recommended gate."
    )
    user_prompt = (
        "PROJECTED BOTTLENECK — not yet critical, but trending there.\n"
        f"Zone: {zone}\n"
        f"Current density: {current_density:.2f} (threshold is 0.6)\n"
        f"Projected critical: {urgency_str}\n"
        f"Confidence: {conf_str}\n"
        f"{gate_info}\n"
        "Generate a preemptive advisory dispatch naming the specific gate to redirect to."
    )
    return _call_groq(system_prompt, user_prompt, fallback)
