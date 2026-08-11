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
        "max_tokens": 60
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


def generate_dispatch(bottleneck_zone: str, severity: float, compliance_trend: str = "Unknown") -> str:
    """
    Confirmed-bottleneck dispatch — density has already crossed the critical threshold.
    Tone: Direct, factual, immediate action required.
    """
    fallback = (
        f"Zone {bottleneck_zone}: Density critical (severity {severity:.1f}). "
        f"Reroute incoming flow immediately."
    )
    system_prompt = (
        "You are a public safety automated dispatch system for a massive crowd event.\n"
        "Generate a short, plain-language radio instruction (1-2 sentences) for ground staff.\n"
        "Tone: Direct, factual, calm. No exclamation points. No marketing language."
    )
    user_prompt = (
        "CONFIRMED BOTTLENECK — density threshold exceeded.\n"
        f"Zone: {bottleneck_zone}\n"
        f"Severity: {severity:.1f}\n"
        f"Compliance trend: {compliance_trend}\n"
        "Generate an immediate dispatch instruction."
    )
    return _call_groq(system_prompt, user_prompt, fallback)


def generate_predictive_dispatch(
    zone: str,
    current_density: float,
    ticks_until: float,
    confidence: str
) -> str:
    """
    Predictive dispatch — density is RISING but not yet critical.
    Tone: Preemptive warning. Recommend early action. Clearly marked as a projection.
    """
    urgency_str = (
        "in under 15 ticks" if ticks_until < 15 else
        "within the next 30 ticks" if ticks_until < 30 else
        "within the next 50 ticks"
    )
    conf_str = confidence.capitalize()
    fallback = (
        f"Zone {zone}: Density rising, currently at {current_density:.2f} — "
        f"projected critical {urgency_str}. "
        f"Recommend early reroute now ({conf_str} confidence)."
    )
    
    system_prompt = (
        "You are a public safety automated dispatch system for a massive crowd event.\n"
        "Generate a short, plain-language preemptive warning (1-2 sentences) for ground staff.\n"
        "Tone: Calm, advisory, factual. This is an early warning, not an active crisis.\n"
        "Do NOT say the zone is already critical. Do NOT use exclamation points."
    )
    user_prompt = (
        "PROJECTED BOTTLENECK — not yet critical, but trending there.\n"
        f"Zone: {zone}\n"
        f"Current density: {current_density:.2f} (threshold is 0.6)\n"
        f"Projected critical: {urgency_str}\n"
        f"Confidence: {conf_str}\n"
        "Generate a preemptive advisory dispatch."
    )
    return _call_groq(system_prompt, user_prompt, fallback)
