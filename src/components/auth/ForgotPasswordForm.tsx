import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Mail, CheckCircle, Loader2, AlertTriangle, Settings } from "lucide-react";
import { SupabaseDiagnostic } from "./SupabaseDiagnostic";

interface ForgotPasswordFormProps {
  onBackToLogin: () => void;
}

export function ForgotPasswordForm({ onBackToLogin }: ForgotPasswordFormProps) {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState("");
  const [showDiagnostic, setShowDiagnostic] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      console.log('Attempting to send password reset email to:', email);
      
      // Use production URL for password reset
      const resetUrl = 'https://lifecaresalon.devzoratech.com/auth/reset-password';
      console.log('Reset URL:', resetUrl);
      
      // Try the standard password reset method first
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: resetUrl,
      });

      console.log('Password reset response:', { error });

      if (error) {
        console.error('Password reset error:', error);
        
        // Provide helpful error messages based on error type
        let errorMessage = error.message || "Failed to send password reset email";
        
        // Check for specific error types
        if (error.message?.includes('redirect') || error.message?.includes('redirect_uri')) {
          errorMessage = "Redirect URL not configured. Please contact your administrator to add the redirect URL to Supabase settings.";
        } else if (error.message?.includes('rate limit') || error.message?.includes('too many')) {
          errorMessage = "Too many requests. Please wait a few minutes before trying again.";
        } else if (error.message?.includes('email') && !error.message.includes('rate limit')) {
          // Try using the resend method as alternative
          console.log('Trying alternative resend method...');
          const { error: resendError } = await supabase.auth.resend({
            type: 'recovery',
            email: email,
            options: {
              emailRedirectTo: resetUrl,
            },
          });
          
          if (resendError) {
            console.error('Resend error:', resendError);
            if (resendError.message?.includes('redirect') || resendError.message?.includes('redirect_uri')) {
              errorMessage = "Redirect URL not configured in Supabase. Please contact your administrator. The redirect URL must be added to: Settings → Authentication → URL Configuration → Redirect URLs";
            } else {
              errorMessage = resendError.message || "Failed to send password reset email. Please check your Supabase email configuration.";
            }
          } else {
            console.log('Password reset email sent via resend method');
            setIsSuccess(true);
            toast({
              title: "Password reset email sent!",
              description: "Please check your email for instructions to reset your password.",
            });
            return; // Exit early on success
          }
        }
        
        setError(errorMessage);
      } else {
        console.log('Password reset email sent successfully');
        setIsSuccess(true);
        toast({
          title: "Password reset email sent!",
          description: "Please check your email for instructions to reset your password.",
        });
      }
    } catch (err) {
      console.error('Unexpected error:', err);
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <Card className="w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
            <CheckCircle className="h-6 w-6 text-green-600" />
          </div>
          <CardTitle className="text-2xl text-green-800">Check Your Email</CardTitle>
          <CardDescription className="text-gray-600">
            We've sent password reset instructions to your email address.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg bg-green-50 p-4 border border-green-200">
            <div className="flex items-center gap-2 text-green-800 mb-2">
              <Mail className="h-4 w-4" />
              <span className="text-sm font-medium">Email Sent Successfully</span>
            </div>
            <p className="text-sm text-green-700 mb-2">
              Please check your email inbox (and spam folder) for a password reset link. 
              Click the link to create a new password for your account.
            </p>
            <div className="bg-blue-50 border border-blue-200 rounded p-3 mt-3">
              <p className="text-xs text-blue-700">
                <strong>Note:</strong> If you don't receive the email within 5 minutes, please check your spam folder or contact your administrator. 
                The email service might need to be configured in your Supabase project settings.
              </p>
            </div>
          </div>
          
          <div className="space-y-3">
            <Button
              onClick={onBackToLogin}
              variant="outline"
              className="w-full"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Sign In
            </Button>
            
            <Button
              onClick={() => {
                setIsSuccess(false);
                setEmail("");
              }}
              variant="ghost"
              className="w-full"
            >
              Try Different Email
            </Button>
            
            {/* Troubleshooting Section */}
            <div className="mt-4 p-3 bg-gray-50 border border-gray-200 rounded-lg">
              <h4 className="text-sm font-medium text-gray-800 mb-2">Troubleshooting:</h4>
              <ul className="text-xs text-gray-600 space-y-1">
                <li>• Check your spam/junk folder</li>
                <li>• Verify the email address is correct</li>
                <li>• Wait 5-10 minutes for delivery</li>
                <li>• Contact your administrator if emails are not being sent</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl text-primary">Forgot Password?</CardTitle>
        <CardDescription className="text-gray-600">
          Enter your email address and we'll send you a link to reset your password.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <div className="space-y-2">
                  <p>{error}</p>
                  <p className="text-xs mt-2">
                    <strong>Need help?</strong> Common issues:
                    <ul className="list-disc list-inside mt-1 space-y-1">
                      <li>Redirect URL not configured in Supabase (Settings → Auth → URL Configuration)</li>
                      <li>Email service not configured (Settings → Auth → SMTP Settings)</li>
                      <li>Check spam folder - emails may be filtered</li>
                      <li>Rate limit reached - wait a few minutes and try again</li>
                    </ul>
                  </p>
                </div>
              </AlertDescription>
            </Alert>
          )}
          
          <div className="space-y-2">
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              type="email"
              placeholder="Enter your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isLoading}
              className="w-full"
            />
          </div>

          <Button type="submit" className="w-full" disabled={isLoading || !email.trim()}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Sending Reset Link...
              </>
            ) : (
              <>
                <Mail className="mr-2 h-4 w-4" />
                Send Reset Link
              </>
            )}
          </Button>

          <Button
            type="button"
            onClick={onBackToLogin}
            variant="outline"
            className="w-full"
            disabled={isLoading}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Sign In
          </Button>

          {/* Diagnostic Section */}
          <div className="mt-4 pt-4 border-t border-gray-200">
            <Button
              type="button"
              onClick={() => setShowDiagnostic(!showDiagnostic)}
              variant="ghost"
              size="sm"
              className="w-full text-gray-600 hover:text-gray-800"
            >
              <Settings className="mr-2 h-4 w-4" />
              {showDiagnostic ? 'Hide' : 'Show'} Diagnostic Tools
            </Button>
            
            {showDiagnostic && (
              <div className="mt-3">
                <SupabaseDiagnostic />
              </div>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
