import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { 
  Users, 
  Shield, 
  Settings, 
  Search, 
  Filter, 
  Edit, 
  Save, 
  X, 
  Clock,
  CheckCircle,
  AlertTriangle,
  Lock,
  Unlock
} from 'lucide-react';

interface PagePermission {
  page_key: string;
  page_name: string;
  page_description: string;
  category: string;
  can_access: boolean;
  can_edit: boolean;
  can_delete: boolean;
  granted_at?: string;
  expires_at?: string;
}

interface UserProfile {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'user';
  is_active: boolean;
}

export function PagePermissionsManager() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [pagePermissions, setPagePermissions] = useState<PagePermission[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [userPermissions, setUserPermissions] = useState<PagePermission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [editingPermissions, setEditingPermissions] = useState<Record<string, Partial<PagePermission>>>({});
  const [expiryDates, setExpiryDates] = useState<Record<string, string>>({});
  
  const { user } = useAuth();
  const { toast } = useToast();

  const fetchUsers = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('full_name');

      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast({
        title: "Error",
        description: "Failed to fetch users",
        variant: "destructive",
      });
    }
  }, [toast]);

  const fetchPagePermissions = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('page_permissions')
        .select('*')
        .eq('is_active', true)
        .order('category, page_name');

      if (error) throw error;
      setPagePermissions(data || []);
    } catch (error) {
      console.error('Error fetching page permissions:', error);
      toast({
        title: "Error",
        description: "Failed to fetch page permissions",
        variant: "destructive",
      });
    }
  }, [toast]);

  const fetchUserPermissions = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase.rpc('get_user_page_permissions', {
        p_user_id: userId
      });

      if (error) throw error;
      setUserPermissions(data || []);
    } catch (error) {
      console.error('Error fetching user permissions:', error);
      toast({
        title: "Error",
        description: "Failed to fetch user permissions",
        variant: "destructive",
      });
    }
  }, [toast]);

  const handleUserSelect = (user: UserProfile) => {
    setSelectedUser(user);
    fetchUserPermissions(user.user_id);
    setIsSheetOpen(true);
  };

  const handlePermissionChange = (pageKey: string, field: keyof PagePermission, value: boolean | string) => {
    setEditingPermissions(prev => ({
      ...prev,
      [pageKey]: {
        ...prev[pageKey],
        [field]: value
      }
    }));
  };

  const handleExpiryChange = (pageKey: string, value: string) => {
    setExpiryDates(prev => ({
      ...prev,
      [pageKey]: value
    }));
  };

  const saveUserPermissions = async () => {
    if (!selectedUser) return;

    try {
      const promises = Object.entries(editingPermissions).map(async ([pageKey, changes]) => {
        const currentPermission = userPermissions.find(p => p.page_key === pageKey);
        const hasChanges = changes.can_access !== undefined || 
                          changes.can_edit !== undefined || 
                          changes.can_delete !== undefined ||
                          expiryDates[pageKey] !== undefined;

        if (!hasChanges) return;

        const canAccess = changes.can_access ?? currentPermission?.can_access ?? false;
        const canEdit = changes.can_edit ?? currentPermission?.can_edit ?? false;
        const canDelete = changes.can_delete ?? currentPermission?.can_delete ?? false;
        const expiresAt = expiryDates[pageKey] ? new Date(expiryDates[pageKey]).toISOString() : null;

        await supabase.rpc('grant_page_permission', {
          p_user_id: selectedUser.user_id,
          p_page_key: pageKey,
          p_can_access: canAccess,
          p_can_edit: canEdit,
          p_can_delete: canDelete,
          p_granted_by: user?.id,
          p_expires_at: expiresAt
        });
      });

      await Promise.all(promises);

      // Refresh user permissions
      await fetchUserPermissions(selectedUser.user_id);
      setEditingPermissions({});
      setExpiryDates({});

      toast({
        title: "Success",
        description: "User permissions updated successfully",
      });
    } catch (error) {
      console.error('Error saving permissions:', error);
      toast({
        title: "Error",
        description: "Failed to save permissions",
        variant: "destructive",
      });
    }
  };

  const revokeAllPermissions = async () => {
    if (!selectedUser) return;

    try {
      const promises = userPermissions
        .filter(p => p.can_access)
        .map(p => supabase.rpc('revoke_page_permission', {
          p_user_id: selectedUser.user_id,
          p_page_key: p.page_key
        }));

      await Promise.all(promises);
      await fetchUserPermissions(selectedUser.user_id);

      toast({
        title: "Success",
        description: "All permissions revoked successfully",
      });
    } catch (error) {
      console.error('Error revoking permissions:', error);
      toast({
        title: "Error",
        description: "Failed to revoke permissions",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      await Promise.all([
        fetchUsers(),
        fetchPagePermissions()
      ]);
      setIsLoading(false);
    };

    loadData();
  }, [fetchUsers, fetchPagePermissions]);

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         user.email.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  const filteredPermissions = userPermissions.filter(permission => {
    const matchesCategory = filterCategory === 'all' || permission.category === filterCategory;
    return matchesCategory;
  });

  const categories = [...new Set(pagePermissions.map(p => p.category))];

  const getPermissionBadge = (permission: PagePermission) => {
    if (permission.expires_at && new Date(permission.expires_at) < new Date()) {
      return <Badge variant="destructive">Expired</Badge>;
    }
    if (permission.can_access) {
      return <Badge variant="default">Access Granted</Badge>;
    }
    return <Badge variant="secondary">No Access</Badge>;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">Page Permissions Management</h2>
            <p className="text-muted-foreground">Manage user access to specific pages</p>
          </div>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading permissions...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Page Permissions Management</h2>
          <p className="text-muted-foreground">Manage user access to specific pages</p>
        </div>
      </div>

      <Tabs defaultValue="users" className="space-y-6">
        <TabsList>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="permissions">Page Permissions</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Users</CardTitle>
              <CardDescription>Select a user to manage their page permissions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center space-x-4 mb-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                  <Input
                    placeholder="Search users..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.full_name}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>
                        <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>
                          {user.role === 'admin' ? 'Admin' : 'User'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={user.is_active ? 'default' : 'destructive'}>
                          {user.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          onClick={() => handleUserSelect(user)}
                          variant="outline"
                          size="sm"
                        >
                          <Settings className="h-4 w-4 mr-2" />
                          Manage Permissions
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="permissions" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Available Pages</CardTitle>
              <CardDescription>All pages that can be assigned permissions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center space-x-4 mb-4">
                <Select value={filterCategory} onValueChange={setFilterCategory}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Filter by category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map(category => (
                      <SelectItem key={category} value={category}>
                        {category.charAt(0).toUpperCase() + category.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pagePermissions
                  .filter(p => filterCategory === 'all' || p.category === filterCategory)
                  .map((page) => (
                    <Card key={page.page_key}>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg">{page.page_name}</CardTitle>
                        <CardDescription>{page.page_description}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <Badge variant="outline">{page.category}</Badge>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* User Permissions Sheet */}
      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader className="space-y-3 pb-6 border-b border-border">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Shield className="h-5 w-5 text-primary" />
              </div>
              <div>
                <SheetTitle className="text-xl font-bold">
                  Manage Permissions
                </SheetTitle>
                <SheetDescription className="text-base">
                  Configure page access for {selectedUser?.full_name}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          {selectedUser && (
            <div className="space-y-6 py-6">
              {/* User Info Card */}
              <Card className="border-2 border-primary/10 shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`p-2 rounded-full ${selectedUser.role === 'admin' ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-600'}`}>
                        {selectedUser.role === 'admin' ? <Shield className="h-4 w-4" /> : <Users className="h-4 w-4" />}
                      </div>
                      <div>
                        <p className="font-semibold text-lg">{selectedUser.full_name}</p>
                        <p className="text-sm text-muted-foreground">{selectedUser.email}</p>
                        <Badge variant={selectedUser.role === 'admin' ? 'default' : 'secondary'} className="mt-1">
                          {selectedUser.role === 'admin' ? 'Administrator' : 'User'}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <Button
                        onClick={revokeAllPermissions}
                        variant="outline"
                        size="sm"
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <X className="h-4 w-4 mr-2" />
                        Revoke All
                      </Button>
                      <Button
                        onClick={saveUserPermissions}
                        size="sm"
                        className="bg-primary hover:bg-primary/90"
                      >
                        <Save className="h-4 w-4 mr-2" />
                        Save Changes
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Permissions Grid */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Page Permissions</h3>
                  <Badge variant="outline" className="text-xs">
                    {filteredPermissions.length} pages
                  </Badge>
                </div>

                <div className="grid gap-4">
                  {filteredPermissions.map((permission) => (
                    <Card key={permission.page_key} className="border border-border hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="space-y-4">
                          {/* Page Header */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <h4 className="font-semibold text-base">{permission.page_name}</h4>
                              {getPermissionBadge(permission)}
                            </div>
                          </div>

                          {/* Page Description */}
                          <p className="text-sm text-muted-foreground">
                            {permission.page_description}
                          </p>

                          {/* Permission Controls */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {/* Access Permission */}
                            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                              <div className="flex items-center space-x-2">
                                <Lock className="h-4 w-4 text-gray-600" />
                                <Label htmlFor={`access-${permission.page_key}`} className="text-sm font-medium">
                                  Access
                                </Label>
                              </div>
                              <Switch
                                id={`access-${permission.page_key}`}
                                checked={editingPermissions[permission.page_key]?.can_access ?? permission.can_access}
                                onCheckedChange={(checked) => 
                                  handlePermissionChange(permission.page_key, 'can_access', checked)
                                }
                              />
                            </div>

                            {/* Edit Permission */}
                            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                              <div className="flex items-center space-x-2">
                                <Edit className="h-4 w-4 text-gray-600" />
                                <Label htmlFor={`edit-${permission.page_key}`} className="text-sm font-medium">
                                  Edit
                                </Label>
                              </div>
                              <Switch
                                id={`edit-${permission.page_key}`}
                                checked={editingPermissions[permission.page_key]?.can_edit ?? permission.can_edit}
                                onCheckedChange={(checked) => 
                                  handlePermissionChange(permission.page_key, 'can_edit', checked)
                                }
                              />
                            </div>

                            {/* Delete Permission */}
                            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                              <div className="flex items-center space-x-2">
                                <X className="h-4 w-4 text-gray-600" />
                                <Label htmlFor={`delete-${permission.page_key}`} className="text-sm font-medium">
                                  Delete
                                </Label>
                              </div>
                              <Switch
                                id={`delete-${permission.page_key}`}
                                checked={editingPermissions[permission.page_key]?.can_delete ?? permission.can_delete}
                                onCheckedChange={(checked) => 
                                  handlePermissionChange(permission.page_key, 'can_delete', checked)
                                }
                              />
                            </div>
                          </div>

                          {/* Expiry Date */}
                          <div className="space-y-2">
                            <Label htmlFor={`expiry-${permission.page_key}`} className="text-sm font-medium">
                              Expiry Date (Optional)
                            </Label>
                            <Input
                              id={`expiry-${permission.page_key}`}
                              type="datetime-local"
                              placeholder="Set expiration date"
                              value={expiryDates[permission.page_key] || ''}
                              onChange={(e) => handleExpiryChange(permission.page_key, e.target.value)}
                              className="w-full"
                            />
                          </div>

                          {/* Permission History */}
                          {(permission.granted_at || permission.expires_at) && (
                            <div className="pt-2 border-t border-border">
                              <div className="flex flex-col space-y-1 text-xs text-muted-foreground">
                                {permission.granted_at && (
                                  <p>Granted: {formatDate(permission.granted_at)}</p>
                                )}
                                {permission.expires_at && (
                                  <p>Expires: {formatDate(permission.expires_at)}</p>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
