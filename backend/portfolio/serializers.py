from rest_framework import serializers

from .models import ContactMessage


class ContactSerializer(serializers.ModelSerializer):
    """
    Validates the contact form. Field rules come from the model (max lengths, email format);
    extra rules and friendlier messages are added here. `website` is a honeypot: people
    never see it, naive bots fill it in.
    """

    website = serializers.CharField(required=False, allow_blank=True, write_only=True)

    class Meta:
        model = ContactMessage
        fields = ["name", "email", "subject", "message", "website"]
        extra_kwargs = {
            "name": {"error_messages": {"blank": "Please enter your name", "required": "Please enter your name"}},
            "email": {"error_messages": {"blank": "Please enter your email", "invalid": "Please enter a valid email"}},
            "subject": {"required": False},
            "message": {"error_messages": {"blank": "Message can't be empty"}},
        }

    def validate_name(self, value: str) -> str:
        return value.strip()

    def validate_message(self, value: str) -> str:
        value = value.strip()
        if len(value) < 10:
            raise serializers.ValidationError("Message should be at least 10 characters")
        if len(value) > 5000:
            raise serializers.ValidationError("Message should be under 5000 characters")
        return value

    def is_bot(self) -> bool:
        return bool(self.validated_data.get("website", "").strip())

    def create(self, validated_data):
        validated_data.pop("website", None)
        return super().create(validated_data)
