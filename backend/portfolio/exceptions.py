"""Every API error leaves as an RFC 7807 problem+json document the frontend can render."""
from rest_framework import exceptions
from rest_framework.views import exception_handler

TITLES = {400: "Validation failed", 404: "Not Found", 405: "Method Not Allowed", 429: "Slow down"}


def problem_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None  # unexpected error: let Django's 500 handling log it

    problem = {
        "type": "about:blank",
        "title": TITLES.get(response.status_code, "Error"),
        "status": response.status_code,
        "instance": context["request"].path,
    }
    if isinstance(exc, exceptions.ValidationError) and isinstance(response.data, dict):
        # {"email": ["Please enter a valid email"]} -> {"email": "Please enter a valid email"}
        problem["detail"] = "Some fields need another look"
        problem["errors"] = {k: (v[0] if isinstance(v, list) and v else str(v)) for k, v in response.data.items()}
    elif isinstance(exc, exceptions.Throttled):
        problem["detail"] = "Too many messages — please try again later"
        problem["retryAfterSeconds"] = int(exc.wait or 60)
    else:
        detail = response.data.get("detail") if isinstance(response.data, dict) else None
        problem["detail"] = str(detail or exc)

    response.data = problem
    response.content_type = "application/problem+json"
    return response
