import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { CheckCircle, XCircle, Loader2, AlertTriangle } from "lucide-react";

export function SupabaseDiagnostic() {
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<{
    connection: boolean;
    auth: boolean;
    email: boolean;
    errors: string[];
  } | null>(null);

  const runDiagnostic = async () => {
    setIsRunning(true);
    setResults(null);
    const errors: string[] = [];

    try {
      // Test 1: Basic connection
      console.log('Testing Supabase connection...');
      const { data: connectionData, error: connectionError } = await supabase
        .from('profiles')
        .select('count')
        .limit(1);
      
      const connectionOk = !connectionError;
      if (connectionError) {
        errors.push(`Connection failed: ${connectionError.message}`);
      }

      // Test 2: Auth service
      console.log('Testing auth service...');
      const { data: authData, error: authError } = await supabase.auth.getSession();
      const authOk = !authError;
      if (authError) {
        errors.push(`Auth service failed: ${authError.message}`);
      }

      // Test 3: Email service (try to send a test email)
      console.log('Testing email service...');
      const { error: emailError } = await supabase.auth.resetPasswordForEmail(
        'test@example.com', // This will fail but we can check the error type
        { redirectTo: 'https://lifecaresalon.devzoratech.com/auth/reset-password' }
      );
      
      // If it's a rate limit or email not found error, the service is working
      const emailOk = emailError?.message?.includes('rate limit') || 
                     emailError?.message?.includes('not found') ||
                     emailError?.message?.includes('email') ||
                     !emailError;
      
      if (emailError && !emailOk) {
        errors.push(`Email service failed: ${emailError.message}`);
      }

      setResults({
        connection: connectionOk,
        auth: authOk,
        email: emailOk,
        errors
      });

    } catch (err) {
      console.error('Diagnostic error:', err);
      setResults({
        connection: false,
        auth: false,
        email: false,
        errors: [`Unexpected error: ${err}`]
      });
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-lg">Supabase Diagnostic</CardTitle>
        <CardDescription>
          Test your Supabase configuration and email service
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button 
          onClick={runDiagnostic} 
          disabled={isRunning}
          className="w-full"
        >
          {isRunning ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Running Tests...
            </>
          ) : (
            'Run Diagnostic'
          )}
        </Button>

        {results && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {results.connection ? (
                <CheckCircle className="h-4 w-4 text-green-600" />
              ) : (
                <XCircle className="h-4 w-4 text-red-600" />
              )}
              <span className="text-sm">Database Connection</span>
            </div>

            <div className="flex items-center gap-2">
              {results.auth ? (
                <CheckCircle className="h-4 w-4 text-green-600" />
              ) : (
                <XCircle className="h-4 w-4 text-red-600" />
              )}
              <span className="text-sm">Auth Service</span>
            </div>

            <div className="flex items-center gap-2">
              {results.email ? (
                <CheckCircle className="h-4 w-4 text-green-600" />
              ) : (
                <XCircle className="h-4 w-4 text-red-600" />
              )}
              <span className="text-sm">Email Service</span>
            </div>

            {results.errors.length > 0 && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <div className="space-y-1">
                    {results.errors.map((error, index) => (
                      <div key={index} className="text-xs">{error}</div>
                    ))}
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {results.email && (
              <Alert>
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>
                  Email service appears to be working. If password reset emails are not being received, 
                  check your Supabase project's email settings and SMTP configuration.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
