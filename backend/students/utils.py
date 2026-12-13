import logging
from django.conf import settings

logger = logging.getLogger(__name__)

def send_activation_sms(phone_number, otp_code):
    message = f"Your SmartTvet verification code is: {otp_code}. It expires in 5 minutes."
    
    if settings.DEBUG:
        # In Development, mock the SMS behavior in your terminal logs
        print("\n" + "="*50)
        print(f"📡 [DEV SMS GATEWAY] Sending to: {phone_number}")
        print(f"💬 Message: {message}")
        print("="*50 + "\n")
        return True
    else:
        # In Production, execute your real Africa's Talking / Twilio client code 
        try:
            # import africastalking
            # ... initialization and real sending execution logic ...
            pass
        except Exception as e:
            logger.error(f"Failed to send production SMS: {str(e)}")
            return False
