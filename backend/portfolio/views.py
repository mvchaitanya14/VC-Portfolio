import platform
import uuid
from datetime import datetime, timezone
from pathlib import Path

import django
from django.conf import settings
from django.http import FileResponse, HttpResponseRedirect
from django.utils.decorators import method_decorator
from django.views.decorators.http import condition
from drf_spectacular.utils import OpenApiTypes, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.views import APIView

from .middleware import metrics
from .models import ContactMessage
from .ratelimit import ContactThrottle
from .repository import get_repository
from .serializers import ContactSerializer
from .services import notify_owner

# Browsers must revalidate (a cheap 304 thanks to the ETag) so edits show up immediately.
NO_CACHE = "public, max-age=0, must-revalidate"


def _portfolio_etag(request, section=None):
    """Content hash of the current data; Django's @condition compares it to If-None-Match."""
    return get_repository().snapshot().version + (f"-{section}" if section else "")


def _with_headers(response: Response) -> Response:
    response["Cache-Control"] = NO_CACHE
    response["X-Data-Version"] = get_repository().snapshot().version
    return response


class PortfolioView(APIView):
    @extend_schema(summary="The whole portfolio document", description="Supports If-None-Match; returns 304 when unchanged.", responses=OpenApiTypes.OBJECT)
    @method_decorator(condition(etag_func=_portfolio_etag))
    def get(self, request):
        return _with_headers(Response(get_repository().snapshot().document))


class PortfolioSectionView(APIView):
    @extend_schema(summary="One top-level section, e.g. profile, skills, projects", responses=OpenApiTypes.OBJECT)
    @method_decorator(condition(etag_func=_portfolio_etag))
    def get(self, request, section: str):
        document = get_repository().snapshot().document
        if section not in document:
            raise NotFound(f"No section named '{section}'")
        return _with_headers(Response(document[section]))


class ResumeView(APIView):
    @extend_schema(summary="The resume named in portfolio.json (resume.file or resume.url)", responses=OpenApiTypes.BINARY)
    def get(self, request):
        snapshot = get_repository().snapshot()
        external = snapshot.text("resume", "url")
        if external:
            return HttpResponseRedirect(external)

        data_dir: Path = settings.PORTFOLIO["DATA_DIR"]
        name = snapshot.text("resume", "file")
        path = (data_dir / name).resolve()
        # Path-traversal guard: "../../etc/passwd" in the JSON must not escape the data folder.
        if not name or not path.is_relative_to(data_dir) or not path.is_file():
            raise NotFound("Resume is not available")

        download = request.query_params.get("download") == "true"
        filename = snapshot.text("resume", "downloadName") or path.name
        response = FileResponse(path.open("rb"), as_attachment=download, filename=filename)
        response["Cache-Control"] = "no-cache"
        return response


class ContactView(APIView):
    throttle_classes = [ContactThrottle]

    @extend_schema(summary="Send a message to the portfolio owner", request=ContactSerializer, responses={202: OpenApiTypes.OBJECT})
    def post(self, request):
        serializer = ContactSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.is_bot():
            # Pretend it worked so bots learn nothing; store nothing.
            return Response({"id": str(uuid.uuid4()), "status": "received"}, status=status.HTTP_202_ACCEPTED)
        message = serializer.save()
        notify_owner(message)
        return Response({"id": str(message.pk), "status": "received"}, status=status.HTTP_202_ACCEPTED)


class StatsView(APIView):
    @extend_schema(summary="Live server statistics", responses=OpenApiTypes.OBJECT)
    def get(self, request):
        repo = get_repository()
        snapshot = repo.snapshot()
        now = datetime.now(timezone.utc)
        return Response(
            {
                "startedAt": metrics.started_at.isoformat(),
                "uptimeSeconds": int((now - metrics.started_at).total_seconds()),
                "apiRequestsServed": metrics.api_requests,
                "notModifiedResponses": metrics.not_modified,
                "averageResponseMillis": round(metrics.average_ms, 2),
                "contactMessagesReceived": ContactMessage.objects.count(),
                "dataVersion": snapshot.version,
                "dataRevision": snapshot.revision,
                "dataLoadedAt": snapshot.loaded_at.isoformat(),
                "lastReloadError": repo.last_reload_error,
                "runtime": f"Python {platform.python_version()} · Django {django.get_version()}",
            }
        )


class HealthView(APIView):
    @extend_schema(summary="Liveness probe used by the host's health check", responses=OpenApiTypes.OBJECT)
    def get(self, request):
        return Response({"status": "UP"})
