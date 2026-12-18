using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Workly.Api.Data;
using Workly.Api.Dtos.MediaProviders;
using Workly.Api.Models;
using Workly.Api.Services;

namespace Workly.Api.Services.MediaProviders;

public sealed class MediaProviderService(
    WorklyDbContext context,
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration
) : IMediaProviderService
{
    private const string GoogleDrive = "google-drive";
    private const string FrameIo = "frame-io";
    private const string GoogleScope =
        "openid email profile https://www.googleapis.com/auth/drive.file";
    private const string FrameIoScope =
        "openid,email,profile,offline_access,additional_info.roles";

    public async Task<ServiceResult<List<MediaProviderConnectionDto>>> GetConnectionsAsync(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (!await IsOrganizationMember(organizationId, userId, cancellationToken))
            return ServiceResult<List<MediaProviderConnectionDto>>.Failure(ServiceError.Forbidden);

        var connections = await context.MediaProviderConnection
            .AsNoTracking()
            .Where(connection => connection.OrganizationId == organizationId)
            .OrderBy(connection => connection.Provider)
            .Select(connection => new MediaProviderConnectionDto(
                connection.Provider,
                connection.ExternalAccountName,
                connection.ExternalEmail,
                connection.CreatedAt))
            .ToListAsync(cancellationToken);

        return ServiceResult<List<MediaProviderConnectionDto>>.Success(connections);
    }

    public async Task<ServiceResult<MediaProviderConnectUrlDto>> BeginConnectAsync(
        string provider,
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (!IsSupportedProvider(provider))
        {
            return ServiceResult<MediaProviderConnectUrlDto>.Failure(
                ServiceError.Invalid,
                "Unsupported media provider.");
        }

        if (!await IsManager(organizationId, userId, cancellationToken))
            return ServiceResult<MediaProviderConnectUrlDto>.Failure(ServiceError.Forbidden);

        if (!TryGetProviderConfiguration(provider, out var settings))
        {
            return ServiceResult<MediaProviderConnectUrlDto>.Failure(
                ServiceError.Conflict,
                $"The {ProviderLabel(provider)} OAuth client is not configured on the API.");
        }

        try
        {
            _ = GetEncryptionKey();
        }
        catch (InvalidOperationException exception)
        {
            return ServiceResult<MediaProviderConnectUrlDto>.Failure(
                ServiceError.Conflict,
                exception.Message);
        }

        var now = DateTimeOffset.UtcNow;
        var state = Convert.ToHexString(RandomNumberGenerator.GetBytes(32))
            .ToLowerInvariant();
        context.ProviderOAuthState.Add(new ProviderOAuthStates
        {
            Id = Guid.NewGuid(),
            StateHash = Hash(state),
            OrganizationId = organizationId,
            UserId = userId,
            Provider = provider,
            ExpiresAt = now.AddMinutes(10),
            CreatedAt = now
        });

        var expiredStates = await context.ProviderOAuthState
            .Where(item => item.ExpiresAt <= now)
            .ToListAsync(cancellationToken);
        context.ProviderOAuthState.RemoveRange(expiredStates);
        await context.SaveChangesAsync(cancellationToken);

        var authorizationUrl = provider == GoogleDrive
            ? BuildGoogleAuthorizationUrl(settings, state)
            : BuildFrameIoAuthorizationUrl(settings, state);

        return ServiceResult<MediaProviderConnectUrlDto>.Success(
            new MediaProviderConnectUrlDto(authorizationUrl));
    }

    public async Task<ProviderCallbackResult> CompleteConnectAsync(
        string provider,
        string state,
        string code,
        CancellationToken cancellationToken)
    {
        if (!IsSupportedProvider(provider) ||
            string.IsNullOrWhiteSpace(state) ||
            string.IsNullOrWhiteSpace(code))
        {
            return new ProviderCallbackResult(false, provider, null);
        }

        var stateHash = Hash(state);
        ProviderOAuthStates? oauthState;
        await using (var transaction =
                     await context.Database.BeginTransactionAsync(cancellationToken))
        {
            oauthState = await context.ProviderOAuthState
                .FromSqlInterpolated(
                    $"SELECT * FROM provider_oauth_states WHERE state_hash = {stateHash} FOR UPDATE")
                .FirstOrDefaultAsync(cancellationToken);

            if (oauthState is null ||
                oauthState.Provider != provider ||
                oauthState.ExpiresAt <= DateTimeOffset.UtcNow)
            {
                return new ProviderCallbackResult(false, provider, null);
            }

            context.ProviderOAuthState.Remove(oauthState);
            await context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }

        if (!await IsManager(
                oauthState.OrganizationId,
                oauthState.UserId,
                cancellationToken))
        {
            return new ProviderCallbackResult(false, provider, null);
        }

        if (!TryGetProviderConfiguration(provider, out var settings))
            return new ProviderCallbackResult(false, provider, oauthState.OrganizationId);

        var tokens = provider == GoogleDrive
            ? await ExchangeGoogleCodeAsync(settings, code, cancellationToken)
            : await ExchangeFrameIoCodeAsync(settings, code, cancellationToken);

        string accountId;
        string accountName;
        string? email;

        if (provider == GoogleDrive)
        {
            (accountId, email) = await GetGoogleAccountAsync(
                tokens.AccessToken,
                cancellationToken);
            accountName = email ?? "Google Drive account";
        }
        else
        {
            (accountId, accountName) = await GetFrameIoAccountAsync(
                tokens.AccessToken,
                cancellationToken);
            email = null;
        }

        var existingConnection = await context.MediaProviderConnection
            .FirstOrDefaultAsync(
                connection =>
                    connection.OrganizationId == oauthState.OrganizationId &&
                    connection.Provider == provider,
                cancellationToken);

        var refreshToken = tokens.RefreshToken;
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            if (existingConnection is null ||
                existingConnection.ExternalAccountId != accountId)
            {
                throw new InvalidOperationException(
                    $"{ProviderLabel(provider)} did not return a refresh token. Reconnect and approve persistent access.");
            }

            refreshToken = Decrypt(existingConnection.EncryptedRefreshToken);
        }

        var now = DateTimeOffset.UtcNow;
        if (existingConnection is null)
        {
            existingConnection = new MediaProviderConnections
            {
                Id = Guid.NewGuid(),
                OrganizationId = oauthState.OrganizationId,
                Provider = provider,
                CreatedAt = now
            };
            context.MediaProviderConnection.Add(existingConnection);
        }

        existingConnection.ConnectedBy = oauthState.UserId;
        existingConnection.ExternalAccountId = accountId;
        existingConnection.ExternalAccountName = accountName;
        existingConnection.ExternalEmail = email;
        existingConnection.EncryptedRefreshToken = Encrypt(refreshToken);
        existingConnection.EncryptedAccessToken = Encrypt(tokens.AccessToken);
        existingConnection.AccessTokenExpiresAt = now.AddSeconds(tokens.ExpiresIn);
        existingConnection.UpdatedAt = now;
        await context.SaveChangesAsync(cancellationToken);

        return new ProviderCallbackResult(true, provider, oauthState.OrganizationId);
    }

    public async Task<ServiceResult<bool>> DisconnectAsync(
        string provider,
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (!IsSupportedProvider(provider))
            return ServiceResult<bool>.Failure(ServiceError.Invalid, "Unsupported media provider.");

        if (!await IsManager(organizationId, userId, cancellationToken))
            return ServiceResult<bool>.Failure(ServiceError.Forbidden);

        var connection = await context.MediaProviderConnection
            .FirstOrDefaultAsync(
                item =>
                    item.OrganizationId == organizationId &&
                    item.Provider == provider,
                cancellationToken);
        if (connection is null)
            return ServiceResult<bool>.Failure(ServiceError.NotFound);

        context.MediaProviderConnection.Remove(connection);
        await context.SaveChangesAsync(cancellationToken);
        return ServiceResult<bool>.Success(true);
    }

    public async Task<ServiceResult<GooglePickerSessionDto>> GetGooglePickerSessionAsync(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (!await IsOrganizationMember(organizationId, userId, cancellationToken))
            return ServiceResult<GooglePickerSessionDto>.Failure(ServiceError.Forbidden);

        var connection = await context.MediaProviderConnection
            .AsNoTracking()
            .FirstOrDefaultAsync(
                item =>
                    item.OrganizationId == organizationId &&
                    item.Provider == GoogleDrive,
                cancellationToken);
        if (connection is null)
            return ServiceResult<GooglePickerSessionDto>.Failure(ServiceError.NotFound);

        if (!TryGetProviderConfiguration(GoogleDrive, out var settings) ||
            string.IsNullOrWhiteSpace(settings.PickerApiKey) ||
            string.IsNullOrWhiteSpace(settings.ProjectNumber))
        {
            return ServiceResult<GooglePickerSessionDto>.Failure(
                ServiceError.Conflict,
                "Google Picker API key and Cloud project number are not configured.");
        }

        var accessToken = await GetAccessTokenAsync(connection, cancellationToken);
        return ServiceResult<GooglePickerSessionDto>.Success(
            new GooglePickerSessionDto(
                accessToken,
                settings.PickerApiKey,
                settings.ProjectNumber));
    }

    public async Task<ServiceResult<List<FrameIoProjectDto>>> GetFrameIoProjectsAsync(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (!await IsOrganizationMember(organizationId, userId, cancellationToken))
            return ServiceResult<List<FrameIoProjectDto>>.Failure(ServiceError.Forbidden);

        var connection = await context.MediaProviderConnection
            .FirstOrDefaultAsync(
                item =>
                    item.OrganizationId == organizationId &&
                    item.Provider == FrameIo,
                cancellationToken);
        if (connection is null)
            return ServiceResult<List<FrameIoProjectDto>>.Failure(ServiceError.NotFound);

        var accessToken = await GetAccessTokenAsync(connection, cancellationToken);
        var projectsPath =
            $"/v4/accounts/{Uri.EscapeDataString(connection.ExternalAccountId)}/projects";
        var projectItems = await GetFrameIoCollectionAsync(
            $"https://api.frame.io{projectsPath}?page_size=100",
            projectsPath,
            accessToken,
            "Unable to load Frame.io projects.",
            cancellationToken);
        var projects = new List<FrameIoProjectDto>();
        foreach (var project in projectItems)
        {
            var id = ReadString(project, "id");
            var name = ReadString(project, "name");
            var rootFolderId = ReadString(project, "root_folder_id");
            if (!string.IsNullOrWhiteSpace(id) &&
                !string.IsNullOrWhiteSpace(rootFolderId))
            {
                projects.Add(new FrameIoProjectDto(id, name ?? "Untitled project", rootFolderId));
            }
        }

        return ServiceResult<List<FrameIoProjectDto>>.Success(projects);
    }

    public async Task<ServiceResult<List<FrameIoChildDto>>> GetFrameIoChildrenAsync(
        Guid organizationId,
        string folderId,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (!await IsOrganizationMember(organizationId, userId, cancellationToken))
            return ServiceResult<List<FrameIoChildDto>>.Failure(ServiceError.Forbidden);

        if (string.IsNullOrWhiteSpace(folderId) || folderId.Length > 256)
            return ServiceResult<List<FrameIoChildDto>>.Failure(ServiceError.Invalid, "Invalid Frame.io folder.");

        var connection = await context.MediaProviderConnection
            .FirstOrDefaultAsync(
                item =>
                    item.OrganizationId == organizationId &&
                    item.Provider == FrameIo,
                cancellationToken);
        if (connection is null)
            return ServiceResult<List<FrameIoChildDto>>.Failure(ServiceError.NotFound);

        var accessToken = await GetAccessTokenAsync(connection, cancellationToken);
        var childrenPath =
            $"/v4/accounts/{Uri.EscapeDataString(connection.ExternalAccountId)}/folders/{Uri.EscapeDataString(folderId)}/children";
        var childItems = await GetFrameIoCollectionAsync(
            $"https://api.frame.io{childrenPath}?page_size=100",
            childrenPath,
            accessToken,
            "Unable to load Frame.io folder contents.",
            cancellationToken);
        var children = new List<FrameIoChildDto>();
        foreach (var item in childItems)
        {
            var id = ReadString(item, "id");
            var name = ReadString(item, "name");
            var type = ReadString(item, "type");
            if (!string.IsNullOrWhiteSpace(id) &&
                !string.IsNullOrWhiteSpace(name) &&
                !string.IsNullOrWhiteSpace(type))
            {
                children.Add(new FrameIoChildDto(
                    id,
                    name,
                    type,
                    ReadString(item, "view_url"),
                    ReadString(item, "media_type"),
                    ReadString(item, "parent_id")));
            }
        }

        return ServiceResult<List<FrameIoChildDto>>.Success(children);
    }

    private async Task<List<JsonElement>> GetFrameIoCollectionAsync(
        string initialUrl,
        string expectedPath,
        string accessToken,
        string errorMessage,
        CancellationToken cancellationToken)
    {
        if (!Uri.TryCreate(initialUrl, UriKind.Absolute, out var currentUri))
            throw new InvalidOperationException(errorMessage);

        var items = new List<JsonElement>();
        var visitedUrls = new HashSet<string>(StringComparer.Ordinal);
        while (true)
        {
            if (currentUri.Scheme != Uri.UriSchemeHttps ||
                !currentUri.Host.Equals("api.frame.io", StringComparison.OrdinalIgnoreCase) ||
                !currentUri.IsDefaultPort ||
                !string.Equals(currentUri.AbsolutePath, expectedPath, StringComparison.Ordinal) ||
                !visitedUrls.Add(currentUri.AbsoluteUri))
            {
                throw new InvalidOperationException(errorMessage);
            }

            using var request = new HttpRequestMessage(HttpMethod.Get, currentUri);
            request.Headers.Authorization =
                new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", accessToken);
            using var response = await httpClientFactory.CreateClient()
                .SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
                throw new InvalidOperationException(errorMessage);

            await using var responseStream =
                await response.Content.ReadAsStreamAsync(cancellationToken);
            using var document = await JsonDocument.ParseAsync(
                responseStream,
                cancellationToken: cancellationToken);
            if (!document.RootElement.TryGetProperty("data", out var data) ||
                data.ValueKind != JsonValueKind.Array)
            {
                throw new InvalidOperationException(errorMessage);
            }

            items.AddRange(data.EnumerateArray().Select(item => item.Clone()));
            var nextPage = document.RootElement.TryGetProperty("links", out var links)
                ? ReadString(links, "next")
                : null;
            if (string.IsNullOrWhiteSpace(nextPage))
                return items;

            if (!Uri.TryCreate(currentUri, nextPage, out currentUri))
                throw new InvalidOperationException(errorMessage);
        }
    }

    private async Task<string> GetAccessTokenAsync(
        MediaProviderConnections connection,
        CancellationToken cancellationToken)
    {
        await using var transaction =
            await context.Database.BeginTransactionAsync(cancellationToken);
        var lockedConnection = await context.MediaProviderConnection
            .FromSqlInterpolated(
                $"SELECT * FROM media_provider_connections WHERE id = {connection.Id} FOR UPDATE")
            .FirstOrDefaultAsync(cancellationToken);
        if (lockedConnection is null)
            throw new InvalidOperationException("The provider connection no longer exists.");

        if (lockedConnection.AccessTokenExpiresAt > DateTimeOffset.UtcNow.AddMinutes(2))
        {
            var currentAccessToken = Decrypt(lockedConnection.EncryptedAccessToken);
            await transaction.CommitAsync(cancellationToken);
            return currentAccessToken;
        }

        if (!TryGetProviderConfiguration(lockedConnection.Provider, out var settings))
            throw new InvalidOperationException("The provider OAuth client is not configured.");

        var refreshToken = Decrypt(lockedConnection.EncryptedRefreshToken);
        var tokens = lockedConnection.Provider == GoogleDrive
            ? await RefreshGoogleTokenAsync(settings, refreshToken, cancellationToken)
            : await RefreshFrameIoTokenAsync(settings, refreshToken, cancellationToken);

        var now = DateTimeOffset.UtcNow;
        lockedConnection.EncryptedAccessToken = Encrypt(tokens.AccessToken);
        if (!string.IsNullOrWhiteSpace(tokens.RefreshToken))
            lockedConnection.EncryptedRefreshToken = Encrypt(tokens.RefreshToken);
        lockedConnection.AccessTokenExpiresAt = now.AddSeconds(tokens.ExpiresIn);
        lockedConnection.UpdatedAt = now;
        await context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return tokens.AccessToken;
    }

    private async Task<TokenResponse> ExchangeGoogleCodeAsync(
        ProviderSettings settings,
        string code,
        CancellationToken cancellationToken) =>
        await SendTokenRequestAsync(
            "https://oauth2.googleapis.com/token",
            new Dictionary<string, string>
            {
                ["code"] = code,
                ["client_id"] = settings.ClientId,
                ["client_secret"] = settings.ClientSecret,
                ["redirect_uri"] = settings.RedirectUri,
                ["grant_type"] = "authorization_code"
            },
            cancellationToken);

    private async Task<TokenResponse> RefreshGoogleTokenAsync(
        ProviderSettings settings,
        string refreshToken,
        CancellationToken cancellationToken) =>
        await SendTokenRequestAsync(
            "https://oauth2.googleapis.com/token",
            new Dictionary<string, string>
            {
                ["refresh_token"] = refreshToken,
                ["client_id"] = settings.ClientId,
                ["client_secret"] = settings.ClientSecret,
                ["grant_type"] = "refresh_token"
            },
            cancellationToken);

    private async Task<TokenResponse> ExchangeFrameIoCodeAsync(
        ProviderSettings settings,
        string code,
        CancellationToken cancellationToken) =>
        await SendTokenRequestAsync(
            "https://ims-na1.adobelogin.com/ims/token/v3",
            new Dictionary<string, string>
            {
                ["code"] = code,
                ["client_id"] = settings.ClientId,
                ["client_secret"] = settings.ClientSecret,
                ["redirect_uri"] = settings.RedirectUri,
                ["grant_type"] = "authorization_code"
            },
            cancellationToken);

    private async Task<TokenResponse> RefreshFrameIoTokenAsync(
        ProviderSettings settings,
        string refreshToken,
        CancellationToken cancellationToken) =>
        await SendTokenRequestAsync(
            "https://ims-na1.adobelogin.com/ims/token/v3",
            new Dictionary<string, string>
            {
                ["refresh_token"] = refreshToken,
                ["client_id"] = settings.ClientId,
                ["client_secret"] = settings.ClientSecret,
                ["grant_type"] = "refresh_token"
            },
            cancellationToken);

    private async Task<TokenResponse> SendTokenRequestAsync(
        string url,
        Dictionary<string, string> form,
        CancellationToken cancellationToken)
    {
        using var response = await httpClientFactory.CreateClient()
            .PostAsync(url, new FormUrlEncodedContent(form), cancellationToken);
        var responseBody = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException(
                "The media provider could not exchange or refresh the OAuth token.");
        }

        using var document = JsonDocument.Parse(responseBody);
        var root = document.RootElement;
        var accessToken = ReadString(root, "access_token");
        if (string.IsNullOrWhiteSpace(accessToken))
            throw new InvalidOperationException("The media provider returned no access token.");

        var expiresIn = ReadInt32(root, "expires_in");
        return new TokenResponse(
            accessToken,
            ReadString(root, "refresh_token"),
            expiresIn > 0 ? expiresIn : 3600);
    }

    private async Task<(string AccountId, string? Email)> GetGoogleAccountAsync(
        string accessToken,
        CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(
            HttpMethod.Get,
            "https://openidconnect.googleapis.com/v1/userinfo");
        request.Headers.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", accessToken);
        using var response = await httpClientFactory.CreateClient()
            .SendAsync(request, cancellationToken);
        var responseBody = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new InvalidOperationException("Unable to identify the connected Google account.");

        using var document = JsonDocument.Parse(responseBody);
        var accountId = ReadString(document.RootElement, "sub");
        if (string.IsNullOrWhiteSpace(accountId))
            throw new InvalidOperationException("Google returned no account identifier.");

        return (accountId, ReadString(document.RootElement, "email"));
    }

    private async Task<(string AccountId, string AccountName)> GetFrameIoAccountAsync(
        string accessToken,
        CancellationToken cancellationToken)
    {
        var accounts = await GetFrameIoCollectionAsync(
            "https://api.frame.io/v4/accounts?page_size=100",
            "/v4/accounts",
            accessToken,
            "Unable to load the connected Frame.io accounts.",
            cancellationToken);
        if (accounts.Count == 0)
            throw new InvalidOperationException(
                "The connected Adobe account has no Frame.io accounts available.");
        if (accounts.Count > 1)
            throw new InvalidOperationException(
                "The connected Adobe account has access to multiple Frame.io accounts. Workly currently supports one account per Adobe login.");

        var account = accounts[0];
        var accountId = ReadString(account, "id");
        if (string.IsNullOrWhiteSpace(accountId))
            throw new InvalidOperationException("Frame.io returned no account identifier.");

        return (accountId, ReadString(account, "display_name") ?? "Frame.io account");
    }

    private bool TryGetProviderConfiguration(
        string provider,
        out ProviderSettings settings)
    {
        var section = provider == GoogleDrive
            ? configuration.GetSection("Integrations:Google")
            : configuration.GetSection("Integrations:FrameIo");
        var clientId = section["ClientId"];
        var clientSecret = section["ClientSecret"];
        var redirectUri = section["RedirectUri"];

        if (string.IsNullOrWhiteSpace(clientId) ||
            string.IsNullOrWhiteSpace(clientSecret) ||
            string.IsNullOrWhiteSpace(redirectUri))
        {
            settings = default!;
            return false;
        }

        settings = new ProviderSettings(
            clientId,
            clientSecret,
            redirectUri,
            section["PickerApiKey"],
            section["ProjectNumber"]);
        return true;
    }

    private static string BuildGoogleAuthorizationUrl(
        ProviderSettings settings,
        string state) =>
        "https://accounts.google.com/o/oauth2/v2/auth?" +
        QueryString(new Dictionary<string, string>
        {
            ["client_id"] = settings.ClientId,
            ["redirect_uri"] = settings.RedirectUri,
            ["response_type"] = "code",
            ["scope"] = GoogleScope,
            ["access_type"] = "offline",
            ["prompt"] = "consent",
            ["include_granted_scopes"] = "true",
            ["state"] = state
        });

    private static string BuildFrameIoAuthorizationUrl(
        ProviderSettings settings,
        string state) =>
        "https://ims-na1.adobelogin.com/ims/authorize/v2?" +
        QueryString(new Dictionary<string, string>
        {
            ["client_id"] = settings.ClientId,
            ["redirect_uri"] = settings.RedirectUri,
            ["response_type"] = "code",
            ["scope"] = FrameIoScope,
            ["state"] = state
        });

    private static string QueryString(Dictionary<string, string> values) =>
        string.Join(
            "&",
            values.Select(pair =>
                $"{Uri.EscapeDataString(pair.Key)}={Uri.EscapeDataString(pair.Value)}"));

    private static bool IsSupportedProvider(string provider) =>
        provider is GoogleDrive or FrameIo;

    private static string ProviderLabel(string provider) =>
        provider == GoogleDrive ? "Google Drive" : "Frame.io";

    private Task<bool> IsOrganizationMember(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken) =>
        context.OrgMember.AnyAsync(
            member =>
                member.OrganizationId == organizationId &&
                member.UserId == userId,
            cancellationToken);

    private Task<bool> IsManager(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken) =>
        context.OrgMember.AnyAsync(
            member =>
                member.OrganizationId == organizationId &&
                member.UserId == userId &&
                (member.Role == "owner" || member.Role == "admin"),
            cancellationToken);

    private string Encrypt(string plaintext)
    {
        var key = GetEncryptionKey();
        var nonce = RandomNumberGenerator.GetBytes(12);
        var plaintextBytes = Encoding.UTF8.GetBytes(plaintext);
        var ciphertext = new byte[plaintextBytes.Length];
        var tag = new byte[16];
        using var aes = new AesGcm(key, tag.Length);
        aes.Encrypt(nonce, plaintextBytes, ciphertext, tag);

        var protectedBytes = new byte[nonce.Length + tag.Length + ciphertext.Length];
        Buffer.BlockCopy(nonce, 0, protectedBytes, 0, nonce.Length);
        Buffer.BlockCopy(tag, 0, protectedBytes, nonce.Length, tag.Length);
        Buffer.BlockCopy(
            ciphertext,
            0,
            protectedBytes,
            nonce.Length + tag.Length,
            ciphertext.Length);
        return Convert.ToBase64String(protectedBytes);
    }

    private string Decrypt(string protectedValue)
    {
        var protectedBytes = Convert.FromBase64String(protectedValue);
        if (protectedBytes.Length < 28)
            throw new InvalidOperationException("Stored provider credentials are invalid.");

        var nonce = protectedBytes.AsSpan(0, 12);
        var tag = protectedBytes.AsSpan(12, 16);
        var ciphertext = protectedBytes.AsSpan(28);
        var plaintext = new byte[ciphertext.Length];
        using var aes = new AesGcm(GetEncryptionKey(), tag.Length);
        aes.Decrypt(nonce, ciphertext, tag, plaintext);
        return Encoding.UTF8.GetString(plaintext);
    }

    private byte[] GetEncryptionKey()
    {
        var configuredKey = configuration["Integrations:TokenEncryptionKey"];
        if (string.IsNullOrWhiteSpace(configuredKey))
        {
            throw new InvalidOperationException(
                "Integrations:TokenEncryptionKey must be configured as a base64-encoded 32-byte key.");
        }

        byte[] key;
        try
        {
            key = Convert.FromBase64String(configuredKey);
        }
        catch (FormatException exception)
        {
            throw new InvalidOperationException(
                "Integrations:TokenEncryptionKey must be a base64-encoded 32-byte key.",
                exception);
        }

        if (key.Length != 32)
        {
            throw new InvalidOperationException(
                "Integrations:TokenEncryptionKey must be a base64-encoded 32-byte key.");
        }

        return key;
    }

    private static string Hash(string value) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)))
            .ToLowerInvariant();

    private static string? ReadString(JsonElement element, string propertyName) =>
        element.TryGetProperty(propertyName, out var property) &&
        property.ValueKind == JsonValueKind.String
            ? property.GetString()
            : null;

    private static int ReadInt32(JsonElement element, string propertyName)
    {
        if (!element.TryGetProperty(propertyName, out var property))
            return 0;
        if (property.ValueKind == JsonValueKind.Number &&
            property.TryGetInt32(out var number))
        {
            return number;
        }
        if (property.ValueKind == JsonValueKind.String &&
            int.TryParse(property.GetString(), out number))
        {
            return number;
        }
        return 0;
    }

    private sealed record ProviderSettings(
        string ClientId,
        string ClientSecret,
        string RedirectUri,
        string? PickerApiKey,
        string? ProjectNumber);

    private sealed record TokenResponse(
        string AccessToken,
        string? RefreshToken,
        int ExpiresIn);
}
