using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Workly.Api.Models;

[Table("media_provider_connections")]
public sealed class MediaProviderConnections
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; }

    [Column("organization_id")]
    public Guid OrganizationId { get; set; }

    [Column("provider")]
    public string Provider { get; set; } = "";

    [Column("connected_by")]
    public Guid ConnectedBy { get; set; }

    [Column("external_account_id")]
    public string ExternalAccountId { get; set; } = "";

    [Column("external_account_name")]
    public string ExternalAccountName { get; set; } = "";

    [Column("external_email")]
    public string? ExternalEmail { get; set; }

    [Column("encrypted_refresh_token")]
    public string EncryptedRefreshToken { get; set; } = "";

    [Column("encrypted_access_token")]
    public string EncryptedAccessToken { get; set; } = "";

    [Column("access_token_expires_at")]
    public DateTimeOffset AccessTokenExpiresAt { get; set; }

    [Column("created_at")]
    public DateTimeOffset CreatedAt { get; set; }

    [Column("updated_at")]
    public DateTimeOffset UpdatedAt { get; set; }
}

[Table("provider_oauth_states")]
public sealed class ProviderOAuthStates
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; }

    [Column("state_hash")]
    public string StateHash { get; set; } = "";

    [Column("organization_id")]
    public Guid OrganizationId { get; set; }

    [Column("user_id")]
    public Guid UserId { get; set; }

    [Column("provider")]
    public string Provider { get; set; } = "";

    [Column("expires_at")]
    public DateTimeOffset ExpiresAt { get; set; }

    [Column("created_at")]
    public DateTimeOffset CreatedAt { get; set; }
}
