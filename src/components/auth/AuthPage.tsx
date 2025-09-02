import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LoginForm } from "./LoginForm";
import { SignUpForm } from "./SignUpForm";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Zap, Shield, Star, Mail, Phone, MapPin } from "lucide-react";
import lifeCareLogo from "@/assets/life-care-logo.png";
import hairShowcase from "@/assets/hair_shocase.jpg";
import salonProducts from "@/assets/saloon_products.jpg";
import rightColumnBg from "@/assets/right_column_bg.jpg";
import saloon_award from "@/assets/saloon_award.jpg";

export function AuthPage() {
  const [activeTab, setActiveTab] = useState("login");

  return (
    <div className="min-h-screen flex flex-col">
      {/* Main Content */}
      <div className="flex-1 flex">
        {/* Left Column - Authentication */}
        <div className="w-full lg:w-1/2 bg-gradient-to-br from-pure-white via-off-white to-light-cream flex items-center justify-center p-8 lg:p-12">
          <div className="w-full max-w-md space-y-6">
            {/* Branding */}
            <div className="text-center space-y-3">
              <div className="flex items-center justify-center space-x-3">
                <img 
                  src={lifeCareLogo} 
                  alt="Life Care" 
                  className="w-20 h-20 object-contain"
                />
                <span className="text-3xl font-bold text-dark-gray">Life Care</span>
              </div>
              <h1 className="text-4xl font-bold text-primary">Welcome back</h1>
              <p className="text-lg text-medium-gray">Sign in to your salon management dashboard</p>
            </div>

            {/* Account Access Section */}
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-xl font-semibold text-dark-gray">Access Your Account</h2>
                <p className="text-base text-medium-gray">Choose your preferred method to continue</p>
              </div>
              
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-2 bg-cream p-1 rounded-lg border border-cream">
                  <TabsTrigger 
                    value="login" 
                    className={`rounded-md transition-all ${
                      activeTab === "login" 
                        ? "bg-primary text-primary-foreground shadow-lg font-semibold" 
                        : "text-dark-gray hover:text-primary hover:bg-light-cream"
                    }`}
                  >
                    Sign In
                  </TabsTrigger>
                  <TabsTrigger 
                    value="signup" 
                    className={`rounded-md transition-all ${
                      activeTab === "signup" 
                        ? "bg-primary text-primary-foreground shadow-lg font-semibold" 
                        : "text-dark-gray hover:text-primary hover:bg-light-cream"
                    }`}
                  >
                    Sign Up
                  </TabsTrigger>
                </TabsList>
                
                <TabsContent value="login" className="mt-6">
                  <LoginForm />
                </TabsContent>
                <TabsContent value="signup" className="mt-6">
                  <SignUpForm />
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>

        {/* Right Column - Salon Showcase */}
        <div className="hidden lg:flex lg:w-1/2 p-8 lg:p-12 items-center justify-center relative overflow-hidden">
          {/* Background Image with Professional Fade */}
                      <div className="absolute inset-0">
              <img 
                src={rightColumnBg} 
                alt="Salon Background" 
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-br from-dark-brown/90 via-primary/85 to-dark-brown/90"></div>
            </div>
          
          <div className="relative z-10 w-full max-w-2xl space-y-8">
            {/* Branding */}
            <div className="flex items-center justify-center space-x-3 mb-8">
              <img 
                src={lifeCareLogo} 
                alt="Life Care" 
                className="w-24 h-24 object-contain"
              />
              <span className="text-4xl font-bold text-pure-white">Life Care</span>
            </div>

            {/* Headline */}
            <div className="text-center space-y-6 mb-8">
              <h2 className="text-5xl font-bold text-pure-white leading-tight">
                The future of{" "}
                <span className="text-accent">
                  salon management
                </span>
              </h2>
              <p className="text-xl text-light-gray leading-relaxed max-w-lg mx-auto">
                Join thousands of salons using AI-powered tools to streamline operations, reduce costs, and deliver exceptional customer care.
              </p>
            </div>

            {/* Salon Showcase Gallery - Now 3 cards including the award */}
            <div className="grid grid-cols-3 gap-4 mb-8">
              {/* Hair Showcase */}
              <div className="bg-gradient-to-br from-primary/30 to-accent/20 rounded-2xl p-6 border border-primary/40 backdrop-blur-sm hover:border-primary/60 transition-all duration-300">
                <div className="w-full h-40 rounded-xl mb-4 overflow-hidden shadow-lg">
                  <img 
                    src={hairShowcase} 
                    alt="Professional Hair Styling" 
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3 className="text-pure-white font-semibold text-center text-lg">Professional Hair Styling</h3>
                <p className="text-light-gray text-sm text-center">Expert techniques & stunning results</p>
              </div>

              {/* Salon Products */}
              <div className="bg-gradient-to-br from-accent/30 to-cream/20 rounded-2xl p-6 border border-accent/40 backdrop-blur-sm hover:border-accent/60 transition-all duration-300">
                <div className="w-full h-40 rounded-xl mb-4 overflow-hidden shadow-lg">
                  <img 
                    src={salonProducts} 
                    alt="Premium Salon Products" 
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3 className="text-pure-white font-semibold text-center text-lg">Premium Products</h3>
                <p className="text-light-gray text-sm text-center">High-quality beauty essentials</p>
              </div>

              {/* Salon Award */}
              <div className="bg-gradient-to-br from-cream/30 to-light-cream/20 rounded-2xl p-6 border border-cream/40 backdrop-blur-sm hover:border-cream/60 transition-all duration-300">
                <div className="w-full h-40 rounded-xl mb-4 overflow-hidden shadow-lg">
                  <img 
                    src={saloon_award} 
                    alt="Salon Excellence Award" 
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3 className="text-pure-white font-semibold text-center text-lg">Excellence Award</h3>
                <p className="text-light-gray text-sm text-center">Recognized for outstanding service</p>
              </div>
            </div>

            {/* Feature Highlights - Streamlined */}
            <div className="grid gap-4 mb-6">
              <div className="flex items-center space-x-3 text-pure-white bg-primary/10 rounded-lg p-3 border border-primary/20">
                <CheckCircle className="w-6 h-6 text-accent" />
                <span className="text-base font-medium">Smart inventory management with real-time tracking</span>
              </div>
              <div className="flex items-center space-x-3 text-pure-white bg-accent/10 rounded-lg p-3 border border-accent/20">
                <Zap className="w-6 h-6 text-cream" />
                <span className="text-base font-medium">Lightning-fast appointment processing</span>
              </div>
              <div className="flex items-center space-x-3 text-pure-white bg-cream/10 rounded-lg p-3 border border-cream/20">
                <Shield className="w-6 h-6 text-light-gray" />
                <span className="text-base font-medium">Secure & GDPR compliant platform</span>
              </div>
            </div>

            {/* Rating */}
            <div className="flex items-center justify-center space-x-3 bg-accent/10 rounded-lg p-4 border border-accent/20">
              <div className="flex space-x-1">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-7 h-7 fill-accent text-accent drop-shadow-sm" />
                ))}
              </div>
              <span className="text-pure-white text-base font-semibold">Trusted by 1000+ salons</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gradient-to-r from-dark-brown via-primary to-dark-brown text-pure-white py-8">
        <div className="max-w-7xl mx-auto px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Company Info */}
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <img 
                  src={lifeCareLogo} 
                  alt="Life Care" 
                  className="w-12 h-12 object-contain"
                />
                <span className="text-lg font-bold text-pure-white">Life Care</span>
              </div>
              <p className="text-light-gray text-sm leading-relaxed">
                The future of salon management. Streamline operations, reduce costs, and deliver exceptional customer care.
              </p>
            </div>

            {/* Contact Information */}
            <div className="space-y-3">
              <h3 className="font-semibold text-base text-pure-white">Contact</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center space-x-2 hover:text-accent transition-colors">
                  <Mail className="w-4 h-4 text-accent" />
                  <span className="text-light-gray">info@devzoratech.com</span>
                </div>
                <div className="flex items-center space-x-2 hover:text-accent transition-colors">
                  <Phone className="w-4 h-4 text-accent" />
                  <span className="text-light-gray">+1 (256) 755-543-250</span>
                </div>
                <div className="flex items-center space-x-2 hover:text-accent transition-colors">
                  <MapPin className="w-4 h-4 text-accent" />
                  <span className="text-light-gray">Kampala Central Region, UG</span>
                </div>
              </div>
            </div>

            {/* Company Details */}
            <div className="space-y-3">
              <h3 className="font-semibold text-base text-pure-white">Company</h3>
              <div className="space-y-2 text-sm">
                <div className="text-light-gray">
                  <p className="font-medium text-pure-white">Devzora Technologies</p>
                  <p>Leading software solutions</p>
                </div>
                <div className="text-light-gray">
                  <p className="font-medium text-pure-white"> </p>
                  <p> </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="border-t border-accent/30 mt-6 pt-6 flex flex-col md:flex-row justify-between items-center">
            <p className="text-light-gray text-sm">
              © 2025 Devzora Technologies. All rights reserved.
            </p>
            <div className="flex space-x-4 mt-2 md:mt-0">
              <a href="#" className="text-medium-gray hover:text-accent text-sm transition-colors">Privacy Policy</a>
              <a href="#" className="text-medium-gray hover:text-accent text-sm transition-colors">Terms of Service</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}