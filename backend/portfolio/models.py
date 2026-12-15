from django.db import models


class ContactMessage(models.Model):
    """A message sent through the site's contact form. Readable in /admin/."""

    name = models.CharField(max_length=100)
    email = models.EmailField(max_length=200)
    subject = models.CharField(max_length=120, blank=True)
    message = models.TextField(max_length=5000)
    received_at = models.DateTimeField(auto_now_add=True, db_index=True)
    emailed = models.BooleanField(default=False)

    class Meta:
        ordering = ["-received_at"]

    def __str__(self) -> str:
        return f"{self.name} <{self.email}>: {self.subject or 'no subject'}"
